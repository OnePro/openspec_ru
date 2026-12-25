import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStateFilePath, startWebServer, stopWebServer } from './server.mjs';
import { CliOperationRunner } from './cli-operations.mjs';
import { computeSourceRevision } from './preview-sandbox.mjs';

const CLI_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../apply/cli.mjs');

function withTempProject(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'openspec-ru-web-'));
  return Promise.resolve()
    .then(() => fn(dir))
    .finally(() => rmSync(dir, { recursive: true, force: true }));
}

function writeFixture(root, relPath, content) {
  const abs = resolve(root, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
  return abs;
}

function createOpenspecFixture(root) {
  writeFixture(
    root,
    'openspec/specs/project-patcher/spec.md',
    '# project-patcher\n\n## Purpose\n\nПатчер проектов пользователя.\n\n## Requirements\n\n### Requirement: Идемпотентность\n\nПовторный запуск SHALL NOT менять файлы.\n\n#### Scenario: Повторный запуск\n\n- **WHEN** патчер запускается второй раз\n- **THEN** файлы не меняются\n',
  );
  writeFixture(root, 'openspec/specs/nested/cap/spec.md', '# nested-cap\n\n## Purpose\n\nВложенная спецификация.\n');
  writeFixture(root, 'openspec/changes/draft-change/proposal.md', '## Зачем\n\nЧерновик без задач.\n');
}

const baseUrl = (port) => `http://127.0.0.1:${port}`;
const postJson = (port, path, token, body = {}, origin = `http://127.0.0.1:${port}`) => fetch(`${baseUrl(port)}${path}`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-OpenSpec-Token': token,
    ...(origin ? { Origin: origin } : {}),
  },
  body: JSON.stringify(body),
});

test('4.1: start web в каталоге без openspec/ завершается кодом 1 и не создаёт state-файл', async () => {
  await withTempProject((dir) => {
    const result = spawnSync(process.execPath, [CLI_PATH, 'start', 'web', dir, '--no-open'], {
      encoding: 'utf8',
      timeout: 20000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /openspec/);
    assert.equal(existsSync(getStateFilePath(dir)), false);
  });
});

test('4.1: GET / отдаёт HTML, GET /api/state отдаёт черновик без tasks.md и вложенные спецификации', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      assert.equal(existsSync(web.stateFile), true);
      const state = JSON.parse(readFileSync(web.stateFile, 'utf8'));
      assert.equal(state.port, web.port);

      const html = await fetch(`${baseUrl(web.port)}/`);
      assert.equal(html.status, 200);
      assert.equal(html.headers.get('content-type'), 'text/html; charset=utf-8');
      const htmlSource = await html.text();
      assert.match(htmlSource, /<title>OpenSpec RU/);
      assert.doesNotMatch(htmlSource, /const ART =/);
      assert.doesNotMatch(htmlSource, /const status = c\.archived/);
      assert.match(htmlSource, /x-text="cur\.schema"/);
      assert.match(htmlSource, /@click\.self="cancelReturnToWork\(\)"/);
      assert.match(htmlSource, /cancelReturnToWork\(\) \{\s*this\.returnSelection = null;\s*this\.returnRef = null;\s*\}/);
      assert.match(htmlSource, /@click="openChange\(c\.id\)"/);
      assert.match(htmlSource, /@click\.stop="openChange\(c\.id, a\.key\)"/);
      assert.match(htmlSource, /openChange\(id, tab = 'proposal'\) \{[\s\S]*?this\.navigate\(OpenSpecUiCore\.changeRoute\(id, tab\)\);/);
      assert.match(htmlSource, /:draggable="canReturnToWork\(c\)" @dragstart="startChangeDrag\(\$event, c\)"/);
      assert.match(htmlSource, /@drop="onColumnDrop\(\$event, col\.key\)"/);
      assert.match(htmlSource, /x-show="canReturnToWork\(cur\)"[^>]*@click="beginReturnToWork\(cur\)"/);
      assert.doesNotMatch(htmlSource, /<(?:script|link)\b[^>]*(?:src|href)=["']https?:\/\//i);
      assert.match(htmlSource, /header \[data-tip\]:not\(button\):not\(input\):not\(select\):not\(textarea\):hover::after/);
      assert.match(htmlSource, /id="control-help-tooltip"/);
      assert.doesNotMatch(htmlSource, /full=1/);
      const helpAsset = await fetch(`${baseUrl(web.port)}/assets/help-content.cjs`);
      assert.equal(helpAsset.status, 200);
      assert.match(helpAsset.headers.get('content-type'), /application\/javascript/);
      assert.match(await helpAsset.text(), /Справочный центр|Обзор панели/);

      for (const [asset, version] of [['alpine-3.14.1.min.js', '3.14.1'], ['tailwind-3.4.17.js', '3.4.17']]) {
        const response = await fetch(`${baseUrl(web.port)}/assets/${asset}`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('content-type'), 'application/javascript; charset=utf-8');
        assert.match(response.headers.get('cache-control'), /immutable/);
        const source = await response.text();
        assert.ok(source.length > 40000);
        assert.match(source, new RegExp(version.replaceAll('.', '\\.')));
      }

      const res = await fetch(`${baseUrl(web.port)}/api/state`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
      const snapshot = await res.json();

      const draft = snapshot.changes.find((c) => c.id === 'draft-change');
      assert.equal(draft.status, 'draft');
      assert.deepEqual(draft.files, {});

      const nested = snapshot.specs.find((s) => s.cap === 'nested/cap');
      assert.equal(nested.path, 'openspec/specs/nested/cap/spec.md');

      const patcher = await (await fetch(`${baseUrl(web.port)}/api/spec?cap=project-patcher`)).json();
      assert.match(patcher.spec.src, /Патчер проектов пользователя/);

      const nextSnapshot = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      assert.ok(nextSnapshot.sequence > snapshot.sequence);
      assert.ok(Date.parse(nextSnapshot.generatedAt) >= Date.parse(snapshot.generatedAt));
    } finally {
      await web.close();
    }
  });
});

test('1.2: detail API отдаёт только выбранный документ, индекс остаётся облегчённым', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const index = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      assert.deepEqual(index.changes[0].files, {});
      assert.equal('src' in index.specs[0], false);

      const changeResponse = await fetch(`${baseUrl(web.port)}/api/change?id=draft-change`);
      assert.equal(changeResponse.status, 200);
      const changeText = await changeResponse.text();
      assert.match(changeText, /Черновик без задач/);
      assert.doesNotMatch(changeText, /Патчер проектов пользователя/);

      const specResponse = await fetch(`${baseUrl(web.port)}/api/spec?cap=${encodeURIComponent('nested/cap')}`);
      assert.equal(specResponse.status, 200);
      const specText = await specResponse.text();
      assert.match(specText, /Вложенная спецификация/);
      assert.doesNotMatch(specText, /Патчер проектов пользователя/);

      assert.equal((await fetch(`${baseUrl(web.port)}/api/change?id=..%2F..%2Foutside`)).status, 404);
      assert.equal((await fetch(`${baseUrl(web.port)}/api/spec?cap=..%2Foutside`)).status, 404);
      assert.equal((await fetch(`${baseUrl(web.port)}/api/change?id=missing`)).status, 404);
    } finally {
      await web.close();
    }
  });
});

test('4.2: API покрытия находит новые возможности и конфликты требований', async () => {
  await withTempProject(async (dir) => {
    writeFixture(dir, 'openspec/specs/nested/cap/spec.md', '# nested-cap\n\n## Requirements\n\n### Requirement: Общее\nТекст.\n');
    const delta = (title) => `## MODIFIED Requirements\n\n### Requirement: ${title}\nТекст.\n\n#### Scenario: Сценарий\n- **WHEN** условие\n- **THEN** результат\n`;
    writeFixture(dir, 'openspec/changes/one/proposal.md', '# Предложение\n');
    writeFixture(dir, 'openspec/changes/one/specs/nested/cap/spec.md', delta('Общее'));
    writeFixture(dir, 'openspec/changes/two/proposal.md', '# Предложение\n');
    writeFixture(dir, 'openspec/changes/two/specs/nested/cap/spec.md', delta('Общее'));
    writeFixture(dir, 'openspec/changes/two/specs/new-cap/spec.md', '## ADDED Requirements\n\n### Requirement: Новое\nТекст.\n');
    writeFixture(dir, 'openspec/changes/three/proposal.md', '# Предложение\n');
    writeFixture(dir, 'openspec/changes/three/specs/nested/cap/spec.md', '## ADDED Requirements\n\n### Requirement: Другое\nТекст.\n');
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const response = await fetch(`${baseUrl(web.port)}/api/coverage`);
      assert.equal(response.status, 200);
      const data = await response.json();
      const nested = data.rows.find((row) => row.cap === 'nested/cap');
      assert.equal(nested.hasMain, true);
      assert.equal(nested.changes.length, 3);
      assert.deepEqual(nested.conflicts[0].changes, ['one', 'two']);
      assert.equal(nested.conflicts.length, 1);
      const created = data.rows.find((row) => row.cap === 'new-cap');
      assert.equal(created.hasMain, false);
      assert.equal(created.conflicts.length, 0);
    } finally {
      await web.close();
    }
  });
});

test('2.3: API поиска возвращает фрагменты содержимого и области', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const specs = await (await fetch(`${baseUrl(web.port)}/api/search?q=${encodeURIComponent('Патчер')}&scope=specs`)).json();
      assert.equal(specs.total, 1);
      assert.equal(specs.results[0].type, 'spec');
      assert.match(specs.results[0].snippet, /Патчер/);
      const changes = await (await fetch(`${baseUrl(web.port)}/api/search?q=${encodeURIComponent('Черновик')}&scope=changes`)).json();
      assert.equal(changes.results[0].id, 'draft-change');
      assert.equal((await fetch(`${baseUrl(web.port)}/api/search?q=test&scope=bad`)).status, 400);
    } finally {
      await web.close();
    }
  });
});

test('2.1: архив отдаёт курсорные страницы и новую dataVersion после изменения', async () => {
  await withTempProject(async (dir) => {
    mkdirSync(resolve(dir, 'openspec'), { recursive: true });
    for (let i = 1; i <= 5; i++) {
      writeFixture(dir, `openspec/changes/archive/2026-01-0${i}-change-${i}/proposal.md`, `# Архив ${i}\n`);
    }
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const first = await (await fetch(`${baseUrl(web.port)}/api/archive?limit=2`)).json();
      assert.equal(first.items.length, 2);
      assert.equal(first.total, 5);
      assert.ok(first.nextCursor);
      const second = await (await fetch(`${baseUrl(web.port)}/api/archive?limit=2&cursor=${encodeURIComponent(first.nextCursor)}`)).json();
      assert.equal(second.items.length, 2);
      assert.ok(second.nextCursor);
      assert.notEqual(second.items[0].folder, first.items[0].folder);
      const third = await (await fetch(`${baseUrl(web.port)}/api/archive?limit=2&cursor=${encodeURIComponent(second.nextCursor)}`)).json();
      assert.equal(third.items.length, 1);
      assert.equal(third.nextCursor, null);
      assert.equal((await fetch(`${baseUrl(web.port)}/api/archive?cursor=missing`)).status, 400);
      assert.equal((await fetch(`${baseUrl(web.port)}/api/archive?limit=0`)).status, 400);
      assert.deepEqual(first.items[0].files, {});

      writeFixture(dir, 'openspec/changes/archive/2026-01-05-change-5/proposal.md', '# Изменённый архив\n');
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 450));
      const updated = await (await fetch(`${baseUrl(web.port)}/api/archive?limit=1`)).json();
      assert.ok(updated.dataVersion > first.dataVersion);
    } finally {
      await web.close();
    }
  });
});

test('4.1: GET /api/events шлёт event: update при изменении файла в openspec/', { timeout: 15000 }, async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    const controller = new AbortController();
    try {
      const res = await fetch(`${baseUrl(web.port)}/api/events`, { signal: controller.signal });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'text/event-stream; charset=utf-8');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const readUntil = async (needle) => {
        while (!buffer.includes(needle)) {
          const { value, done } = await reader.read();
          if (done) throw new Error(`SSE закрыт до получения «${needle}»`);
          buffer += decoder.decode(value, { stream: true });
        }
      };

      await readUntil(': connected');
      writeFixture(dir, 'openspec/changes/draft-change/proposal.md', '## Зачем\n\nОбновлённый черновик.\n');
      await readUntil('event: update');
      assert.match(buffer, /event: update\ndata: \{"ts":\d+,"dataVersion":\d+,"paths":\[[^\]]*\]\}/);
      assert.match(buffer, /openspec\/changes\/draft-change\/proposal\.md/);
    } finally {
      controller.abort();
      await web.close();
    }
  });
});

test('5.1: POST требует Origin и токен, HTML получает no-store, большое тело отклоняется', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const html = await fetch(`${baseUrl(web.port)}/`);
      assert.equal(html.headers.get('cache-control'), 'no-store');
      const htmlSource = await html.text();
      assert.match(htmlSource, new RegExp(web.authToken));

      const noOrigin = await postJson(web.port, '/api/shutdown', web.authToken, {}, null);
      assert.equal(noOrigin.status, 403);
      const foreign = await postJson(web.port, '/api/shutdown', web.authToken, {}, 'https://evil.example');
      assert.equal(foreign.status, 403);
      const badToken = await postJson(web.port, '/api/shutdown', 'wrong-token');
      assert.equal(badToken.status, 403);
      const tooLarge = await postJson(web.port, '/api/shutdown', web.authToken, { value: 'x'.repeat(17000) });
      assert.equal(tooLarge.status, 413);
      assert.equal((await fetch(`${baseUrl(web.port)}/api/state`)).status, 200);
    } finally {
      await web.close();
    }
  });
});

test('5.3: API отклоняет неизвестные действия и пути, не раскрывает токен в ответах', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    const controller = new AbortController();
    try {
      const unknown = await postJson(web.port, '/api/unknown', web.authToken);
      assert.equal(unknown.status, 404);
      const traversal = await postJson(web.port, '/api/tasks', web.authToken, { change: '../../outside', ref: 0 });
      assert.ok(traversal.status >= 400);
      const excessive = await postJson(web.port, '/api/unknown', web.authToken, { value: 'x'.repeat(17000) });
      assert.equal(excessive.status, 413);

      const stateText = await (await fetch(`${baseUrl(web.port)}/api/state`)).text();
      assert.equal(stateText.includes(web.authToken), false);
      const operationsText = await (await fetch(`${baseUrl(web.port)}/api/operations`)).text();
      assert.equal(operationsText.includes(web.authToken), false);
      const events = await fetch(`${baseUrl(web.port)}/api/events`, { signal: controller.signal });
      const reader = events.body.getReader();
      const chunk = await reader.read();
      assert.equal(new TextDecoder().decode(chunk.value).includes(web.authToken), false);
      controller.abort();
    } finally {
      controller.abort();
      await web.close();
    }
  });
});

test('6.1: POST /api/tasks атомарно меняет один маркер и отклоняет конфликты и пути', async () => {
  await withTempProject(async (dir) => {
    const original = Buffer.from('## 1. Работа\r\n\r\n- [ ] 1.1 Первая\r\n- [X] 1.2 Вторая\r\n', 'utf8');
    writeFixture(dir, 'openspec/changes/demo/.openspec.yaml', 'schema: spec-driven\n');
    writeFixture(dir, 'openspec/changes/demo/proposal.md', '# Предложение\n');
    writeFixture(dir, 'openspec/changes/demo/tasks.md', original);
    writeFixture(dir, 'openspec/changes/archive/2026-01-01-old/.openspec.yaml', 'schema: spec-driven\n');
    writeFixture(dir, 'openspec/changes/archive/2026-01-01-old/tasks.md', '- [x] 1.1 Архив\n');
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const snapshot = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      const demo = snapshot.changes.find((c) => c.id === 'demo');
      const ref = demo.taskGroups[0].items[0].ref;
      const response = await postJson(web.port, '/api/tasks', web.authToken, {
        change: demo.folder,
        ref,
        done: true,
        revision: demo.tasksRevision,
      });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.state.changes.find((c) => c.id === 'demo').done, 2);
      const expected = Buffer.from(original.toString('utf8').replace('- [ ] 1.1', '- [x] 1.1'), 'utf8');
      assert.deepEqual(readFileSync(resolve(dir, 'openspec/changes/demo/tasks.md')), expected);

      const external = Buffer.concat([expected, Buffer.from('Внешняя правка\r\n', 'utf8')]);
      writeFileSync(resolve(dir, 'openspec/changes/demo/tasks.md'), external);
      const conflict = await postJson(web.port, '/api/tasks', web.authToken, {
        change: demo.folder,
        ref,
        done: false,
        revision: demo.tasksRevision,
      });
      assert.equal(conflict.status, 409);
      assert.deepEqual(readFileSync(resolve(dir, 'openspec/changes/demo/tasks.md')), external);

      const current = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      const currentDemo = current.changes.find((c) => c.id === 'demo');
      const badRef = await postJson(web.port, '/api/tasks', web.authToken, {
        change: demo.folder,
        ref: 0,
        done: true,
        revision: currentDemo.tasksRevision,
      });
      assert.equal(badRef.status, 400);
      const archived = (await (await fetch(`${baseUrl(web.port)}/api/change?id=2026-01-01-old`)).json()).change;
      const archiveResponse = await postJson(web.port, '/api/tasks', web.authToken, {
        change: archived.folder,
        ref: 0,
        done: false,
        revision: archived.tasksRevision,
      });
      assert.equal(archiveResponse.status, 404);
      const traversal = await postJson(web.port, '/api/tasks', web.authToken, {
        change: '../../outside',
        ref: 0,
        done: true,
        revision: currentDemo.tasksRevision,
      });
      assert.equal(traversal.status, 404);
    } finally {
      await web.close();
    }
  });
});

test('6.1: возврат задачи переводит изменение в todo или progress и журналирует конфликт', async () => {
  await withTempProject(async (dir) => {
    writeFixture(dir, 'openspec/changes/single/tasks.md', '## 1. Работа\n\n- [x] 1.1 Единственная\n');
    writeFixture(dir, 'openspec/changes/multiple/tasks.md', '## 1. Работа\n\n- [x] 1.1 Первая\n- [X] 1.2 Вторая\n');
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const snapshot = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      const single = snapshot.changes.find((change) => change.id === 'single');
      const multiple = snapshot.changes.find((change) => change.id === 'multiple');

      const singleResponse = await postJson(web.port, '/api/tasks', web.authToken, {
        change: single.folder,
        ref: single.taskGroups[0].items[0].ref,
        done: false,
        revision: single.tasksRevision,
      });
      assert.equal(singleResponse.status, 200);
      const singleResult = await singleResponse.json();
      assert.equal(singleResult.change.status, 'todo');
      assert.equal(singleResult.state.changes.find((change) => change.id === 'single').status, 'todo');
      assert.equal(readFileSync(resolve(dir, 'openspec/changes/single/tasks.md'), 'utf8'), '## 1. Работа\n\n- [ ] 1.1 Единственная\n');

      const multipleResponse = await postJson(web.port, '/api/tasks', web.authToken, {
        change: multiple.folder,
        ref: multiple.taskGroups[0].items[1].ref,
        done: false,
        revision: multiple.tasksRevision,
      });
      assert.equal(multipleResponse.status, 200);
      const multipleResult = await multipleResponse.json();
      assert.equal(multipleResult.change.status, 'progress');
      assert.equal(multipleResult.change.done, 1);
      const multipleExpected = '## 1. Работа\n\n- [x] 1.1 Первая\n- [ ] 1.2 Вторая\n';
      assert.equal(readFileSync(resolve(dir, 'openspec/changes/multiple/tasks.md'), 'utf8'), multipleExpected);

      let operations = (await (await fetch(`${baseUrl(web.port)}/api/operations`)).json()).operations;
      assert.equal(operations[0].type, 'task');
      assert.equal(operations[0].status, 'success');
      assert.equal(operations[1].status, 'success');

      const external = `${multipleExpected}Внешняя правка\n`;
      writeFileSync(resolve(dir, 'openspec/changes/multiple/tasks.md'), external);
      const conflict = await postJson(web.port, '/api/tasks', web.authToken, {
        change: multiple.folder,
        ref: multiple.taskGroups[0].items[0].ref,
        done: false,
        revision: multiple.tasksRevision,
      });
      assert.equal(conflict.status, 409);
      assert.equal(readFileSync(resolve(dir, 'openspec/changes/multiple/tasks.md'), 'utf8'), external);
      operations = (await (await fetch(`${baseUrl(web.port)}/api/operations`)).json()).operations;
      assert.equal(operations[0].type, 'task');
      assert.equal(operations[0].change, 'multiple');
      assert.equal(operations[0].status, 'conflict');
    } finally {
      await web.close();
    }
  });
});

test('3.2: API валидации показывает running, кеш, повторную проверку и устаревание', async () => {
  await withTempProject(async (dir) => {
    writeFixture(dir, 'openspec/changes/done/.openspec.yaml', 'schema: spec-driven\n');
    writeFixture(dir, 'openspec/changes/done/proposal.md', '# Предложение\n');
    writeFixture(dir, 'openspec/changes/done/tasks.md', '- [x] 1.1 Готово\n');
    const report = { items: [{ id: 'done', type: 'change', valid: false, issues: [{ level: 'ERROR', path: 'file', message: 'bad' }] }], summary: { totals: { failed: 1 } } };
    const single = { id: 'done', type: 'change', valid: true, issues: [] };
    const script = writeFixture(dir, 'fake-validation.mjs', `const args = process.argv.slice(2);\nif (args.includes('--all')) { await new Promise((r) => setTimeout(r, 200)); console.log(${JSON.stringify(JSON.stringify(report))}); } else { console.log(${JSON.stringify(JSON.stringify(single))}); }\n`);
    const cliRunner = new CliOperationRunner(dir, { command: process.execPath, prefixArgs: [script] });
    const web = await startWebServer(dir, { port: 0, openBrowser: false, cliRunner });
    try {
      assert.equal((await postJson(web.port, '/api/validate-all', 'bad-token')).status, 403);
      const pending = postJson(web.port, '/api/validate-all', web.authToken);
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 60));
      let current = await (await fetch(`${baseUrl(web.port)}/api/validation`)).json();
      assert.equal(current.running, true);
      const result = await (await pending).json();
      assert.equal(result.reportAvailable, true);
      current = await (await fetch(`${baseUrl(web.port)}/api/validation`)).json();
      assert.equal(current.running, false);
      assert.equal(current.report.items[0].valid, false);

      await postJson(web.port, '/api/validate', web.authToken, { change: 'done' });
      current = await (await fetch(`${baseUrl(web.port)}/api/validation`)).json();
      assert.equal(current.report.items[0].valid, true);
      writeFixture(dir, 'openspec/changes/done/proposal.md', '# Внешняя правка\n');
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 450));
      current = await (await fetch(`${baseUrl(web.port)}/api/validation`)).json();
      assert.equal(current.stale, true);
    } finally {
      await web.close();
    }
  });
});

test('5.3: preview API применяет все операции в песочнице и не меняет исходники', { timeout: 30000 }, async () => {
  await withTempProject(async (dir) => {
    const writeChange = (id, done = true) => {
      writeFixture(dir, `openspec/changes/${id}/.openspec.yaml`, 'schema: spec-driven\n');
      writeFixture(dir, `openspec/changes/${id}/proposal.md`, '# Предложение\n\n## Зачем\n\nПроверка.\n\n## Что изменится\n\n- Изменить спецификацию.\n\n## Возможности\n\n### Новые возможности\n\n- `cap`: Проверка.\n');
      writeFixture(dir, `openspec/changes/${id}/design.md`, '# Дизайн\n');
      writeFixture(dir, `openspec/changes/${id}/tasks.md`, `- [${done ? 'x' : ' '}] 1.1 Работа\n`);
    };
    writeChange('demo');
    writeChange('bad');
    writeChange('todo', false);
    writeFixture(dir, 'openspec/specs/cap/spec.md', '# cap\n\n## Purpose\n\nПроверка.\n\n## Requirements\n\n### Requirement: Изменяемое\nСтарый текст.\n\n#### Scenario: Старый\n- **WHEN** старое\n- **THEN** старое\n\n### Requirement: Удаляемое\nУдалить.\n\n#### Scenario: Удаление\n- **WHEN** удаление\n- **THEN** удалено\n\n### Requirement: Старое имя\nОдинаковое тело.\n\n#### Scenario: Переименование\n- **WHEN** условие\n- **THEN** результат\n');
    writeFixture(dir, 'openspec/changes/demo/specs/cap/spec.md', '## ADDED Requirements\n\n### Requirement: Добавленное\nНовый текст.\n\n#### Scenario: Добавление\n- **WHEN** добавление\n- **THEN** добавлено\n\n## MODIFIED Requirements\n\n### Requirement: Изменяемое\nНовый текст.\n\n#### Scenario: Старый\n- **WHEN** старое\n- **THEN** старое\n\n#### Scenario: Новый\n- **WHEN** новое\n- **THEN** новое\n\n## REMOVED Requirements\n\n### Requirement: Удаляемое\n**Reason**: Устарело.\n**Migration**: Использовать добавленное.\n\n## RENAMED Requirements\n\n- FROM: `### Requirement: Старое имя`\n- TO: `### Requirement: Новое имя`\n');
    writeFixture(dir, 'openspec/changes/bad/specs/cap/spec.md', 'Обычный текст без дельты.\n');
    writeFixture(dir, 'openspec/changes/todo/specs/cap/spec.md', '## ADDED Requirements\n\n### Requirement: Незавершённое\nТекст.\n\n#### Scenario: Работа\n- **WHEN** работа\n- **THEN** результат\n');
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const beforeRevision = computeSourceRevision(dir);
      assert.equal((await postJson(web.port, '/api/preview-archive', 'bad-token', { change: 'demo' })).status, 403);
      const response = await postJson(web.port, '/api/preview-archive', web.authToken, { change: 'demo' });
      assert.equal(response.status, 200);
      const text = await response.text();
      assert.doesNotMatch(text, /openspec-ru-preview-/);
      const result = JSON.parse(text);
      assert.equal(result.ok, true, result.stderr || result.stdout);
      assert.equal(result.sourceRevision, beforeRevision);
      const operations = result.preview.specs[0].requirements.map((requirement) => requirement.operation).sort();
      assert.deepEqual(operations, ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']);
      assert.equal(result.preview.specs[0].requirements.find((requirement) => requirement.operation === 'RENAMED').to, 'Новое имя');
      assert.ok(result.preview.files.length > 0);
      assert.equal(computeSourceRevision(dir), beforeRevision);

      const bad = await (await postJson(web.port, '/api/preview-archive', web.authToken, { change: 'bad' })).json();
      assert.equal(bad.ok, false);
      assert.equal(bad.preview, null);
      assert.equal((await postJson(web.port, '/api/preview-archive', web.authToken, { change: 'todo' })).status, 409);
      assert.equal(computeSourceRevision(dir), beforeRevision);
    } finally {
      await web.close();
    }
  });
});

test('7.2: защищённые API выполняют создание, валидацию и архивацию через реальный CLI', { timeout: 30000 }, async () => {
  await withTempProject(async (dir) => {
    mkdirSync(resolve(dir, 'openspec'), { recursive: true });
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const denied = await postJson(web.port, '/api/changes', 'bad-token', { name: 'demo', schema: 'spec-driven' });
      assert.equal(denied.status, 403);
      const createdResponse = await postJson(web.port, '/api/changes', web.authToken, { name: 'demo', schema: 'spec-driven' });
      assert.equal(createdResponse.status, 200);
      const created = await createdResponse.json();
      assert.equal(created.ok, true, created.stderr);
      assert.equal(existsSync(resolve(dir, 'openspec/changes/demo/.openspec.yaml')), true);

      const invalid = await (await postJson(web.port, '/api/validate', web.authToken, { change: 'demo' })).json();
      assert.equal(invalid.ok, false);
      assert.notEqual(invalid.exitCode, 0);

      writeFixture(dir, 'openspec/changes/demo/proposal.md', '# Предложение\n\n## Зачем\n\nПроверка.\n\n## Что изменится\n\n- Добавить возможность.\n\n## Возможности\n\n### Новые возможности\n\n- `demo`: Проверочная возможность.\n');
      writeFixture(dir, 'openspec/changes/demo/design.md', '# Дизайн\n\n## Контекст\n\nПроверка.\n');
      writeFixture(dir, 'openspec/changes/demo/specs/demo/spec.md', '# Дельта спецификации\n\n## ADDED Requirements\n\n### Requirement: Проверка\nСистема SHALL проходить проверку.\n\n#### Scenario: Успех\n- **WHEN** запущена проверка\n- **THEN** ошибок нет\n');
      writeFixture(dir, 'openspec/changes/demo/tasks.md', '## 1. Работа\n\n- [ ] 1.1 Проверить\n');
      const valid = await (await postJson(web.port, '/api/validate', web.authToken, { change: 'demo' })).json();
      assert.equal(valid.ok, true, valid.stderr || valid.stdout);
      const unfinished = await postJson(web.port, '/api/archive', web.authToken, { change: 'demo' });
      assert.equal(unfinished.status, 409);

      writeFixture(dir, 'openspec/changes/demo/tasks.md', '## 1. Работа\n\n- [x] 1.1 Проверить\n');
      const archived = await (await postJson(web.port, '/api/archive', web.authToken, { change: 'demo' })).json();
      assert.equal(archived.ok, true, archived.stderr || archived.stdout);
      const archivedChange = (await (await fetch(`${baseUrl(web.port)}/api/change?id=demo`)).json()).change;
      assert.equal(archivedChange.status, 'archive');
      assert.equal(existsSync(resolve(dir, 'openspec/changes/archive')), true);
    } finally {
      await web.close();
    }
  });
});

test('7.3: журнал показывает running, success, error и conflict без утечки токена', async () => {
  await withTempProject(async (dir) => {
    for (const id of ['done', 'fail', 'demo']) {
      writeFixture(dir, `openspec/changes/${id}/.openspec.yaml`, 'schema: spec-driven\n');
      writeFixture(dir, `openspec/changes/${id}/proposal.md`, '# Предложение\n');
      writeFixture(dir, `openspec/changes/${id}/tasks.md`, id === 'demo' ? '- [ ] 1.1 Работа\n' : '- [x] 1.1 Готово\n');
    }
    const script = writeFixture(dir, 'fake-cli.mjs', `if (process.argv.includes('done')) await new Promise((r) => setTimeout(r, 200));\nif (process.argv.includes('fail')) { console.error('fake failure'); process.exitCode = 2; } else console.log('{}');\n`);
    const cliRunner = new CliOperationRunner(dir, { command: process.execPath, prefixArgs: [script] });
    const web = await startWebServer(dir, { port: 0, openBrowser: false, cliRunner });
    try {
      const pending = postJson(web.port, '/api/validate', web.authToken, { change: 'done' });
      await new Promise((r) => setTimeout(r, 60));
      let operations = (await (await fetch(`${baseUrl(web.port)}/api/operations`)).json()).operations;
      assert.equal(operations.find((op) => op.change === 'done').status, 'running');
      await pending;
      operations = (await (await fetch(`${baseUrl(web.port)}/api/operations`)).json()).operations;
      assert.equal(operations.find((op) => op.change === 'done').status, 'success');

      await postJson(web.port, '/api/validate', web.authToken, { change: 'fail' });
      operations = (await (await fetch(`${baseUrl(web.port)}/api/operations`)).json()).operations;
      assert.equal(operations.find((op) => op.change === 'fail').status, 'error');
      assert.match(operations.find((op) => op.change === 'fail').stderr, /fake failure/);

      const snapshot = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      const demo = snapshot.changes.find((c) => c.id === 'demo');
      writeFileSync(resolve(dir, 'openspec/changes/demo/tasks.md'), '- [ ] 1.1 Внешняя правка\n');
      const conflict = await postJson(web.port, '/api/tasks', web.authToken, {
        change: 'demo', ref: 0, done: true, revision: demo.tasksRevision,
      });
      assert.equal(conflict.status, 409);
      const current = await (await fetch(`${baseUrl(web.port)}/api/state`)).json();
      const currentDemo = current.changes.find((c) => c.id === 'demo');
      await postJson(web.port, '/api/tasks', web.authToken, {
        change: 'demo', ref: 0, done: true, revision: currentDemo.tasksRevision,
      });
      const response = await fetch(`${baseUrl(web.port)}/api/operations`);
      const text = await response.text();
      assert.equal(text.includes(web.authToken), false);
      operations = JSON.parse(text).operations;
      assert.equal(operations.find((op) => op.type === 'task' && op.status === 'conflict').change, 'demo');
      assert.equal(operations.find((op) => op.type === 'task' && op.status === 'success').change, 'demo');
    } finally {
      await web.close();
    }
  });
});

test('4.1: stopWebServer останавливает сервер и удаляет state-файл', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const saved = JSON.parse(readFileSync(web.stateFile, 'utf8'));
      assert.equal(saved.token, web.authToken);
      if (process.platform !== 'win32') assert.equal(statSync(web.stateFile).mode & 0o777, 0o600);
      const closed = once(web.server, 'close');
      const result = await stopWebServer(dir);
      assert.equal(result.ok, true);
      assert.equal(result.exitCode, 0);
      assert.equal(result.port, web.port);
      await closed;
      assert.equal(existsSync(web.stateFile), false);

      const again = await stopWebServer(dir);
      assert.equal(again.ok, false);
      assert.equal(again.exitCode, 1);
    } finally {
      await web.close();
    }
  });
});

test('4.1: POST /api/shutdown закрывает сервер и удаляет state-файл', async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const web = await startWebServer(dir, { port: 0, openBrowser: false });
    try {
      const closed = once(web.server, 'close');
      const res = await postJson(web.port, '/api/shutdown', web.authToken);
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true });
      await closed;
      assert.equal(existsSync(web.stateFile), false);
    } finally {
      await web.close();
    }
  });
});

test('5.1: start web --detach возвращает управление сразу, сервер отвечает, stop web его гасит', { timeout: 30000 }, async () => {
  await withTempProject(async (dir) => {
    createOpenspecFixture(dir);
    const started = spawnSync(
      process.execPath,
      [CLI_PATH, 'start', 'web', dir, '--detach', '--no-open', '--port', '0'],
      { encoding: 'utf8', timeout: 20000 },
    );
    assert.equal(started.status, 0, `stderr: ${started.stderr}`);
    assert.match(started.stdout, /запущен в фоне: http:\/\/localhost:\d+ \(PID \d+\)/);

    const stateFile = getStateFilePath(dir);
    const state = JSON.parse(readFileSync(stateFile, 'utf8'));
    const res = await fetch(`${baseUrl(state.port)}/api/state`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).changes.some((c) => c.id === 'draft-change'), true);

    const stopped = spawnSync(process.execPath, [CLI_PATH, 'stop', 'web', dir], { encoding: 'utf8', timeout: 20000 });
    assert.equal(stopped.status, 0, `stderr: ${stopped.stderr}`);
    assert.equal(existsSync(stateFile), false);
    await new Promise((r) => setTimeout(r, 300));
    await assert.rejects(fetch(`${baseUrl(state.port)}/api/state`));
  });
});
