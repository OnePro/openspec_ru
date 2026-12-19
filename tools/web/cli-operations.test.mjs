import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { CliOperationRunner } from './cli-operations.mjs';

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'openspec-ru-cli-ops-'));
  const write = (rel, content) => {
    const abs = resolve(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  };
  write('openspec/changes/done/.openspec.yaml', 'schema: spec-driven\n');
  write('openspec/changes/done/proposal.md', '# Предложение\n');
  write('openspec/changes/done/tasks.md', '- [x] 1.1 Готово\n');
  write('openspec/changes/todo/.openspec.yaml', 'schema: spec-driven\n');
  write('openspec/changes/todo/tasks.md', '- [ ] 1.1 Работа\n');
  const log = resolve(dir, 'argv.json');
  const script = resolve(dir, 'fake-cli.mjs');
  writeFileSync(script, `import { writeFileSync } from 'node:fs';\nconst args = process.argv.slice(2);\nwriteFileSync(${JSON.stringify(log)}, JSON.stringify(args));\nif (process.env.FAKE_DELAY) setTimeout(() => {}, Number(process.env.FAKE_DELAY));\nif (process.env.FAKE_JSON) process.stdout.write(process.env.FAKE_JSON);\nif (process.env.FAKE_OUTPUT) process.stdout.write('x'.repeat(Number(process.env.FAKE_OUTPUT)));\nif (process.env.FAKE_EXIT) process.exitCode = Number(process.env.FAKE_EXIT);\nif (!process.env.FAKE_JSON && !process.env.FAKE_OUTPUT) console.log('{}');\n`);
  const runner = (options = {}) => new CliOperationRunner(dir, {
    command: process.execPath,
    prefixArgs: [script],
    ...options,
  });
  return { dir, log, runner };
}

test('7.1 CLI runner: формирует только фиксированные аргументы и валидирует операции', async () => {
  const { dir, log, runner } = fixture();
  try {
    const created = await runner().create('new-change', 'spec-driven');
    assert.equal(created.ok, true);
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), ['new', 'change', 'new-change', '--schema', 'spec-driven', '--json']);
    await assert.rejects(Promise.resolve().then(() => runner().create('done', 'spec-driven')), /уже существует/);
    await assert.rejects(Promise.resolve().then(() => runner().create('bad name', 'spec-driven')), /kebab-case/);
    await assert.rejects(Promise.resolve().then(() => runner().create('valid-name', 'unknown')), /схема/);
    await assert.rejects(Promise.resolve().then(() => runner().archive('todo')), /выполненными задачами/);
    const validated = await runner().validate('done');
    assert.equal(validated.ok, true);
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), ['validate', 'done', '--type', 'change', '--no-interactive', '--json']);
    const archived = await runner().archive('done');
    assert.equal(archived.ok, true);
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), ['archive', 'done', '--yes', '--json']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('7.1 CLI runner: блокирует параллельную операцию, ограничивает вывод и время', async () => {
  const { dir, runner } = fixture();
  try {
    const slow = runner({ env: { ...process.env, FAKE_DELAY: '150' } });
    const first = slow.validate('done');
    await assert.rejects(Promise.resolve().then(() => slow.validate('done')), /уже выполняется/);
    assert.equal((await first).ok, true);

    const limited = await runner({ maxOutputChars: 20, env: { ...process.env, FAKE_OUTPUT: '100' } }).validate('done');
    assert.equal(limited.stdout.length, 20);
    const failed = await runner({ env: { ...process.env, FAKE_EXIT: '2' } }).validate('done');
    assert.equal(failed.ok, false);
    assert.equal(failed.exitCode, 2);
    const timedOut = await runner({ timeoutMs: 20, env: { ...process.env, FAKE_DELAY: '200' } }).validate('done');
    assert.equal(timedOut.timedOut, true);
    assert.equal(timedOut.exitCode, 124);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('3.1 validateAll: различает отчёты CLI, warnings и повреждённый JSON', async () => {
  const { dir, log, runner } = fixture();
  try {
    const successReport = { items: [{ id: 'demo', type: 'change', valid: true, issues: [], durationMs: 4 }], summary: { totals: { failed: 0 } }, version: '1.0' };
    const success = await runner({ env: { ...process.env, FAKE_JSON: JSON.stringify(successReport) } }).validateAll();
    assert.equal(success.ok, true);
    assert.equal(success.reportAvailable, true);
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), ['validate', '--all', '--json']);

    const failedReport = {
      items: [
        { id: 'bad', type: 'change', valid: false, issues: [{ level: 'ERROR', path: 'file', message: 'bad' }], durationMs: 5 },
        { id: 'warn', type: 'spec', valid: true, issues: [{ level: 'WARNING', path: 'requirements[0]', message: 'long' }], durationMs: 2 },
      ],
      summary: { totals: { failed: 1 } },
    };
    const validator = runner({ env: { ...process.env, FAKE_JSON: JSON.stringify(failedReport), FAKE_EXIT: '1' } });
    const failed = await validator.validateAll();
    assert.equal(failed.reportAvailable, true);
    assert.equal(failed.ok, false);
    assert.equal(failed.exitCode, 1);
    assert.equal(failed.report.items[1].issues[0].level, 'WARNING');
    assert.equal(validator.validationCache.report.items.length, 2);

    const corrupted = await runner({ env: { ...process.env, FAKE_JSON: 'not-json', FAKE_EXIT: '2' } }).validateAll();
    assert.equal(corrupted.report, null);
    assert.equal(corrupted.reportAvailable, false);
    assert.equal(corrupted.ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('5.2 previewArchive: использует фиксированные аргументы, журнал и очистку при ошибке/отмене', async () => {
  const { dir, log, runner } = fixture();
  try {
    let successSandbox;
    const journal = { start: () => 'op', finish: (id, status) => { journal.status = status; } };
    const success = await runner({ journal, sandboxOptions: { onCreated: (path) => { successSandbox = path; } } }).previewArchive('done');
    assert.equal(success.ok, true);
    assert.equal(success.sourceRevision.length, 64);
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), ['archive', 'done', '--yes', '--json']);
    assert.equal(JSON.stringify(success).includes(successSandbox), false);
    assert.equal(existsSync(successSandbox), false);
    assert.equal(journal.status, 'success');

    let failedSandbox;
    const failed = await runner({ env: { ...process.env, FAKE_EXIT: '2' }, sandboxOptions: { onCreated: (path) => { failedSandbox = path; } } }).previewArchive('done');
    assert.equal(failed.ok, false);
    assert.equal(existsSync(failedSandbox), false);

    let cancelledSandbox;
    const slowRunner = runner({ env: { ...process.env, FAKE_DELAY: '500' }, sandboxOptions: { onCreated: (path) => { cancelledSandbox = path; } } });
    const pending = slowRunner.previewArchive('done');
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
    slowRunner.cancelAll();
    assert.equal((await pending).ok, false);
    assert.equal(existsSync(cancelledSandbox), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
