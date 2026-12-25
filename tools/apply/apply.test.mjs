import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  CONTEXT_SNIPPET,
  DEFAULT_BUNDLE_DIR,
  REPO_ROOT,
  applyRuPatch,
  detectLegacyV1Artifacts,
  inspectSkillEdits,
  fingerprintReleasedContent,
  installGlobalCliShim,
  majorVersion,
  pullLatestRuntimeFromGithub,
  readBundleMeta,
  readRuState,
  replaceBetweenMarkers,
} from './index.mjs';
import { runCli } from './cli.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = resolve(__dirname, 'cli.mjs');
const DIR_PATH = resolve(__dirname);
const CYRILLIC = /[А-Яа-яЁё]/;
const META = readBundleMeta();
const SKILL_FILES = META.skillFiles;

/** Изолированный sandbox: <root>/home и <root>/project (с .git по умолчанию). Реальный $HOME не используется. */
function withSandbox(fn, { initGit = true } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'openspec-ru-apply-')));
  const home = join(root, 'home');
  const project = join(root, 'project');
  mkdirSync(home, { recursive: true });
  mkdirSync(project, { recursive: true });
  if (initGit) mkdirSync(join(project, '.git'), { recursive: true });
  try {
    return fn({ root, home, project });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function writeFixtureFile(root, relPath, content) {
  const abs = resolve(root, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
  return abs;
}

const enStub = (skill, file) => `---\nname: ${skill}\n---\nEnglish ${skill}/${file}\n`;
const sha = (text) => createHash('sha256').update(text).digest('hex');

/** Кладёт EN-заглушки всех файлов скилла в <skillsRoot>/<skill>/. */
function installEnSkill(skillsRoot, skill) {
  for (const file of SKILL_FILES[skill]) {
    writeFixtureFile(skillsRoot, `${skill}/${file}`, enStub(skill, file));
  }
}

/** Копия бандла, где EN-отпечатки соответствуют заглушкам enStub. */
function makeStubBundle(root) {
  const bundleDir = join(root, 'bundle');
  cpSync(DEFAULT_BUNDLE_DIR, bundleDir, { recursive: true });
  const meta = readBundleMeta(bundleDir);
  for (const key of Object.keys(meta.fingerprints.en)) {
    const [skill, ...rest] = key.split('/');
    meta.fingerprints.en[key] = sha(enStub(skill, rest.join('/')));
  }
  writeFileSync(join(bundleDir, 'bundle-meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  return bundleDir;
}

const read = (p) => readFileSync(p, 'utf8');

function extractFrontmatterName(content) {
  const m = content.match(/^---\r?\n[\s\S]*?\r?\n---/);
  if (!m) return null;
  const nameLine = m[0].match(/^name:\s*(.+)$/m);
  return nameLine ? nameLine[1].trim() : null;
}

function capture() {
  let out = '';
  let err = '';
  return {
    io: { stdout: { write: (s) => { out += s; } }, stderr: { write: (s) => { err += s; } } },
    get out() { return out; },
    get err() { return err; },
  };
}

/** Поддельный `openspec` в изолированном PATH: --version → version, остальные вызовы пишутся в лог. */
function makeFakeOpenspec(root, version = '2.4.2') {
  const binDir = join(root, 'bin');
  const log = join(root, 'openspec.log');
  mkdirSync(binDir, { recursive: true });
  const fake = join(binDir, 'openspec');
  writeFileSync(fake, `#!/bin/sh\nif [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi\necho "$@" >> "$OPENSPEC_LOG"\nexit 0\n`, 'utf8');
  chmodSync(fake, 0o755);
  return { binDir, log, env: { PATH: `${binDir}${delimiter}${process.env.PATH}`, OPENSPEC_LOG: log } };
}

/** Запускает runCli в процессе с PATH, где `openspec` — поддельный (не реальный установленный CLI). */
function runCliHermetic(root, argv, io, version) {
  const { binDir } = makeFakeOpenspec(root, version);
  const prev = process.env.PATH;
  process.env.PATH = binDir;
  try {
    return runCli(argv, io);
  } finally {
    process.env.PATH = prev;
  }
}

function invokeNodeCli(entryPath, args, { cwd = REPO_ROOT, env = {} } = {}) {
  return spawnSync(process.execPath, [entryPath, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, OPENSPEC_RU_OFFLINE: '1', ...env },
  });
}

const OPTS = { installedVersion: null };

test('scope global: многофайловый роутер и скиллы в ~/.agents/skills, без .git, state.json, .skill-lock.json не тронут', () => {
  withSandbox(({ home, project }) => {
    const skills = join(home, '.agents/skills');
    installEnSkill(skills, 'openspec');
    installEnSkill(skills, 'openspec-propose');
    const notes = writeFixtureFile(skills, 'openspec/references/my-notes.md', 'мои заметки\n');
    const extraInSkill = writeFixtureFile(skills, 'openspec-propose/extra.txt', 'user file\n');
    const third = writeFixtureFile(skills, 'third-party/SKILL.md', '---\nname: third-party\n---\nTP\n');
    const customOs = writeFixtureFile(skills, 'openspec-custom/SKILL.md', '---\nname: openspec-custom\n---\nmine\n');
    const lockPath = writeFixtureFile(home, '.agents/.skill-lock.json', '{"version":3,"skills":{}}\n');
    const lockBefore = read(lockPath);

    const res = applyRuPatch(project, { ...OPTS, scope: 'global', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.exitCode, 0);
    assert.equal(res.effectiveScope, 'global');
    assert.equal(res.skills.updated.length, 4 + 1);

    for (const file of SKILL_FILES.openspec) {
      const text = read(join(skills, 'openspec', file));
      assert.match(text, CYRILLIC, file);
      assert.doesNotMatch(text, /^English /m, file);
    }
    const propose = read(join(skills, 'openspec-propose/SKILL.md'));
    assert.match(propose, CYRILLIC);
    assert.equal(extractFrontmatterName(propose), 'openspec-propose');

    // openspec-ui установлен в общем корне
    assert.match(read(join(skills, 'openspec-ui/SKILL.md')), /name: openspec-ui/);
    assert.equal(res.bonus.updated.length, 1);

    // чужое и пользовательское не тронуто
    assert.equal(read(notes), 'мои заметки\n');
    assert.equal(read(extraInSkill), 'user file\n');
    assert.match(read(third), /TP/);
    assert.match(read(customOs), /mine/);
    assert.equal(read(lockPath), lockBefore);

    // state.json в <home>/.openspec-ru/
    const state = readRuState(home);
    assert.equal(state.bundleVersion, META.upstream.tag);
    assert.ok(state.files[realpathSync(join(skills, 'openspec/SKILL.md'))]);
    assert.equal(existsSync(join(project, 'openspec')), false);

    // Повторный запуск идемпотентен
    const second = applyRuPatch(project, { ...OPTS, scope: 'global', homeDir: home });
    assert.equal(second.totalUpdated, 0);
    assert.equal(second.allUpToDate, true);
    assert.match(second.report, /уже актуальны/i);
  }, { initGit: false });
});

test('scope project: симлинки дедуплицируются и сохраняются, повторный запуск идемпотентен', () => {
  withSandbox(({ home, project }) => {
    const shared = join(project, '.agents/skills');
    installEnSkill(shared, 'openspec-explore');
    mkdirSync(join(project, '.claude/skills'), { recursive: true });
    symlinkSync('../../.agents/skills/openspec-explore', join(project, '.claude/skills/openspec-explore'));

    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.skills.updated.length, 3);
    assert.equal(res.skills.updated[0].path, realpathSync(join(shared, 'openspec-explore/SKILL.md')));
    assert.match(read(join(shared, 'openspec-explore/SKILL.md')), CYRILLIC);

    const link = join(project, '.claude/skills/openspec-explore');
    assert.equal(lstatSync(link).isSymbolicLink(), true);
    assert.match(read(join(link, 'SKILL.md')), CYRILLIC);

    // openspec-ui — в общем каталоге и симлинком в каталоге инструмента
    assert.equal(existsSync(join(shared, 'openspec-ui/SKILL.md')), true);
    const uiLink = join(project, '.claude/skills/openspec-ui');
    assert.equal(lstatSync(uiLink).isSymbolicLink(), true);
    assert.equal(readlinkSync(uiLink), '../../.agents/skills/openspec-ui');
    assert.equal(realpathSync(uiLink), realpathSync(join(shared, 'openspec-ui')));
    assert.equal(res.bonus.updated.length, 2);

    const second = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(second.totalUpdated, 0);
    assert.equal(second.allUpToDate, true);
    assert.equal(second.bonus.updated.length, 0);
    assert.equal(second.bonus.unchanged.length, 2);
    assert.equal(lstatSync(link).isSymbolicLink(), true);
    assert.equal(lstatSync(uiLink).isSymbolicLink(), true);
  });
});

test('openspec-ui в общем корне: dry-run не создаёт симлинк, реальный каталог инструмента обновляется как обычно', () => {
  withSandbox(({ home, project }) => {
    const shared = join(project, '.agents/skills');
    installEnSkill(shared, 'openspec-explore');
    installEnSkill(join(project, '.claude/skills'), 'openspec-propose');
    writeFixtureFile(project, '.kiro/skills/openspec-ui/SKILL.md', 'old ui\n');
    installEnSkill(join(project, '.kiro/skills'), 'openspec-explore');

    const dry = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home, dryRun: true });
    assert.equal(dry.ok, true, dry.report);
    assert.equal(existsSync(join(project, '.claude/skills/openspec-ui')), false);
    assert.ok(dry.bonus.updated.some((e) => e.path === join(project, '.claude/skills/openspec-ui')));

    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(lstatSync(join(project, '.claude/skills/openspec-ui')).isSymbolicLink(), true);
    // реальный каталог остаётся каталогом, SKILL.md в нём обновлён
    assert.equal(lstatSync(join(project, '.kiro/skills/openspec-ui')).isSymbolicLink(), false);
    assert.match(read(join(project, '.kiro/skills/openspec-ui/SKILL.md')), /name: openspec-ui/);
    assert.equal(res.ok, true, res.report);
  });
});

test('config.yaml: хвостовой комментарий в skillsScope и flow-map preset разбираются без потери настроек', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    installEnSkill(join(project, '.agents/skills'), 'openspec-explore');
    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\nskillsScope: project # keep local\n');
    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.effectiveScope, 'project');
    assert.match(read(join(home, '.agents/skills/openspec-explore/SKILL.md')), /^English /m);
    assert.match(read(join(project, '.agents/skills/openspec-explore/SKILL.md')), CYRILLIC);
  });

  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const cfg = writeFixtureFile(project, 'openspec/config.yaml', 'preset: { name: team }\nrules: { a: 1 }\n');
    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.schemas.skippedBecausePreset, true);
    assert.equal(existsSync(join(project, 'openspec/schemas')), false);
    assert.match(read(cfg), /^preset: \{ name: team \}\n/);
  });

  withSandbox(({ home, project }) => {
    // Нераспознаваемый синтаксис (якорь) + skillsScope: разбор по строкам
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    installEnSkill(join(project, '.agents/skills'), 'openspec-explore');
    writeFixtureFile(project, 'openspec/config.yaml', 'base: &b {x: 1}\n# skillsScope: global\nskillsScope: project # local\n');
    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.effectiveScope, 'project');
    assert.match(read(join(home, '.agents/skills/openspec-explore/SKILL.md')), /^English /m);
  });
});

test('CONTEXT_SNIPPET совпадает с init апстрима: три строки, включая сохранение английских ключевых слов', () => {
  assert.equal(
    CONTEXT_SNIPPET,
    'context: |\n  Language: Russian\n  All artifacts must be written in Russian.\n  Keep OpenSpec structural headings and SHALL/MUST keywords in English.\n',
  );
});

test('битый симлинк скилла пропускается с предупреждением', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(project, '.agents/skills'), 'openspec-explore');
    mkdirSync(join(project, '.claude/skills'), { recursive: true });
    symlinkSync('../../nowhere', join(project, '.claude/skills/openspec-propose'));
    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true);
    assert.ok(res.warnings.some((w) => /битый симлинк/i.test(w)));
  });
});

test('auto: глобальные скиллы + проект только с openspec/config.yaml → скиллы, схемы и русский context', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const cfg = writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\n# мой комментарий\nrules:\n  tasks: []\n');

    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.exitCode, 0);
    assert.match(read(join(home, '.agents/skills/openspec-explore/SKILL.md')), CYRILLIC);
    assert.match(read(join(project, 'openspec/schemas/spec-driven/schema.yaml')), CYRILLIC);
    assert.equal(existsSync(join(project, '.agents/skills')), false);

    const cfgText = read(cfg);
    assert.match(cfgText, /^schema: spec-driven\ncontext: \|\n  Language: Russian\n  All artifacts must be written in Russian\.\n  Keep OpenSpec structural headings and SHALL\/MUST keywords in English\.\n# мой комментарий\nrules:/);
    assert.equal(res.configUpdated, true);

    const second = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(second.allUpToDate, true);
    assert.equal(read(cfg), cfgText);
  });
});

test('auto: skillsScope: project патчит проектные скиллы и не трогает глобальные', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    installEnSkill(join(project, '.agents/skills'), 'openspec-explore');
    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\nskillsScope: project\n');

    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.effectiveScope, 'project');
    assert.match(read(join(project, '.agents/skills/openspec-explore/SKILL.md')), CYRILLIC);
    assert.match(read(join(home, '.agents/skills/openspec-explore/SKILL.md')), /^English /m);
    assert.equal(existsSync(join(home, '.agents/skills/openspec-ui')), false);
    assert.match(read(join(project, 'openspec/config.yaml')), /skillsScope: project/);
  });
});

test('preset в config.yaml без локальной схемы: схемы не создаются, preset и lifecycle сохраняются', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const cfg = writeFixtureFile(project, 'openspec/config.yaml', 'preset: my-preset\nlifecycle:\n  stage: draft\n');

    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.schemas.skippedBecausePreset, true);
    assert.equal(existsSync(join(project, 'openspec/schemas')), false);
    const text = read(cfg);
    assert.match(text, /^preset: my-preset\ncontext: \|\n  Language: Russian/);
    assert.match(text, /lifecycle:\n {2}stage: draft\n$/);

    // Если локальная схема уже есть — обновляется
    mkdirSync(join(project, 'openspec/schemas/spec-driven'), { recursive: true });
    const res2 = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res2.schemas.skippedBecausePreset, false);
    assert.match(read(join(project, 'openspec/schemas/spec-driven/schema.yaml')), CYRILLIC);
  });
});

test('config.yaml с preset-картой не ломается при вставке context', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const cfg = writeFixtureFile(project, 'openspec/config.yaml', 'preset:\n  name: x\n  extends: y\nrules: {}\n');
    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.match(read(cfg), /^preset:\n {2}name: x\n {2}extends: y\ncontext: \|\n/);
  });
});

test('многофайловый роутер openspec: SKILL.md и 3 references/*.md переведены, пользовательский файл цел', () => {
  withSandbox(({ home, project }) => {
    const skills = join(project, '.agents/skills');
    installEnSkill(skills, 'openspec');
    const notes = writeFixtureFile(skills, 'openspec/references/my-notes.md', 'notes\n');
    assert.equal(SKILL_FILES.openspec.length, 4);

    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(res.skills.updated.length, 4);
    for (const file of SKILL_FILES.openspec) {
      assert.match(read(join(skills, 'openspec', file)), CYRILLIC, file);
    }
    assert.equal(read(notes), 'notes\n');
  });
});

test('inspectSkillEdits: чистые EN, чистые RU и ручная правка SKILL.md', () => {
  withSandbox(({ root, home, project }) => {
    const bundleDir = makeStubBundle(root);
    const skills = join(home, '.agents/skills');
    installEnSkill(skills, 'openspec');
    installEnSkill(skills, 'openspec-explore');
    const args = { targetDir: project, scope: 'global', bundleDir, homeDir: home };

    const en = inspectSkillEdits(args);
    assert.deepEqual(en, { clean: true, modifiedFiles: [], checkedCount: 7 });

    const res = applyRuPatch(project, { ...OPTS, scope: 'global', bundleDir, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(inspectSkillEdits(args).clean, true);

    // RU-отпечатки распознаются и без state.json
    rmSync(join(home, '.openspec-ru'), { recursive: true });
    assert.equal(inspectSkillEdits(args).clean, true);

    const edited = join(skills, 'openspec-explore/SKILL.md');
    writeFileSync(edited, `${read(edited)}\nМоя правка\n`, 'utf8');
    const after = inspectSkillEdits(args);
    assert.equal(after.clean, false);
    assert.deepEqual(after.modifiedFiles, [realpathSync(edited)]);
  });
});

test('inspectSkillEdits: EN-проекция Eve и отпечаток выпущенного релиза считаются чистыми', () => {
  withSandbox(({ root, home, project }) => {
    const bundleDir = makeStubBundle(root);
    const metaPath = join(bundleDir, 'bundle-meta.json');
    const skillFile = join(home, '.agents/skills/openspec-explore/SKILL.md');
    const args = { targetDir: project, scope: 'global', bundleDir, homeDir: home };
    const eveText = '---\nname: openspec-explore\n---\nEve copy\r\n';
    writeFixtureFile(home, '.agents/skills/openspec-explore/SKILL.md', eveText);
    assert.equal(inspectSkillEdits(args).clean, false);

    const meta = readBundleMeta(bundleDir);
    meta.fingerprints.enEve['openspec-explore/SKILL.md'] = sha(eveText.replace(/\r\n/g, '\n'));
    writeFileSync(metaPath, JSON.stringify(meta), 'utf8');
    assert.equal(inspectSkillEdits(args).clean, true);

    // Выпущенный релиз: generatedBy с другой версией нормализуется
    const released = '\uFEFF---\nname: openspec-explore\ngeneratedBy: "1.2.3"\n---\nBody\n';
    const releasedOld = released.replace('1.2.3', '0.9.0');
    meta.fingerprints.enEve = {};
    meta.fingerprints.released = [fingerprintReleasedContent(releasedOld)];
    writeFileSync(metaPath, JSON.stringify(meta), 'utf8');
    writeFileSync(skillFile, released, 'utf8');
    assert.equal(fingerprintReleasedContent(released), fingerprintReleasedContent(releasedOld));
    assert.match(fingerprintReleasedContent(released), /^[0-9a-f]{16}$/);
    assert.equal(inspectSkillEdits(args).clean, true);

    // Свободный текст generatedBy существенен
    writeFileSync(skillFile, released.replace('"1.2.3"', 'my note'), 'utf8');
    assert.equal(inspectSkillEdits(args).clean, false);
  });

  // Реальный бандл содержит оба набора отпечатков
  assert.ok(Object.keys(META.fingerprints.enEve).length > 0);
  assert.ok(META.fingerprints.released.length > 0);
});

test('major mismatch: CLI 1.16.0 против бандла 2.4.2 блокирует; с allowVersionMismatch — предупреждение', () => {
  assert.equal(majorVersion('v2.4.2'), 2);
  withSandbox(({ home, project }) => {
    const skill = join(home, '.agents/skills/openspec-explore/SKILL.md');
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');

    const blocked = applyRuPatch(project, { scope: 'global', homeDir: home, installedVersion: '1.16.0' });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.exitCode, 1);
    assert.match(blocked.report, /1\.16\.0/);
    assert.match(blocked.report, /2\.4\.2/);
    assert.match(blocked.report, /v1\.16\.0/);
    assert.match(blocked.report, /--allow-version-mismatch/);
    assert.match(read(skill), /^English /m);

    const allowed = applyRuPatch(project, { scope: 'global', homeDir: home, installedVersion: '1.16.0', allowVersionMismatch: true });
    assert.equal(allowed.ok, true, allowed.report);
    assert.ok(allowed.warnings.some((w) => /мажорная версия/i.test(w)));
    assert.match(read(skill), CYRILLIC);
  });

  // minor-расхождение — только предупреждение
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const res = applyRuPatch(project, { scope: 'global', homeDir: home, installedVersion: '2.3.0' });
    assert.equal(res.ok, true);
    assert.equal(res.warnings.length, 1);
    const same = applyRuPatch(project, { scope: 'global', homeDir: home, installedVersion: '2.4.9' });
    assert.equal(same.warnings.length, 0);
  });
});

test('legacy v1: /opsx-команды и .amazonq дают предупреждение, файлы не меняются', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(project, '.agents/skills'), 'openspec-explore');
    const cmd = writeFixtureFile(project, '.claude/commands/opsx/apply.md', 'EN opsx apply\n');
    const cursor = writeFixtureFile(project, '.cursor/commands/opsx-new.md', 'EN cursor\n');
    const amazon = writeFixtureFile(project, '.amazonq/prompts/foo.md', 'amazon\n');

    const found = detectLegacyV1Artifacts(project, META);
    assert.ok(found.some((f) => f.files.includes('.claude/commands/opsx/apply.md')));
    assert.ok(found.some((f) => f.files.includes('.cursor/commands/opsx-new.md')));
    assert.ok(found.some((f) => f.id === 'amazon-q' && f.retired));

    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.ok(res.warnings.some((w) => /openspec update/.test(w) && /\.claude/.test(w)));
    assert.ok(res.warnings.some((w) => /Kiro/.test(w)));
    assert.equal(read(cmd), 'EN opsx apply\n');
    assert.equal(read(cursor), 'EN cursor\n');
    assert.equal(read(amazon), 'amazon\n');
  });
});

test('legacy v1: глобальные ~/.codex/prompts/opsx-*.md обнаруживаются только при заданном homeDir', () => {
  withSandbox(({ home, project }) => {
    writeFixtureFile(home, '.codex/prompts/opsx-apply.md', 'x\n');
    writeFixtureFile(home, '.codex/prompts/mine.md', 'y\n');
    assert.deepEqual(detectLegacyV1Artifacts(project, META), []);
    const found = detectLegacyV1Artifacts(project, META, { homeDir: home });
    assert.equal(found.length, 1);
    assert.deepEqual(found[0].files, ['~/.codex/prompts/opsx-apply.md']);
    // каталога проекта может не быть — глобальные артефакты всё равно найдены
    assert.equal(detectLegacyV1Artifacts(join(project, 'nope'), META, { homeDir: home }).length, 1);
  });
});

test('.git: project/all и auto с проектным openspec требуют .git; пустая область и неверный scope → код 1', () => {
  withSandbox(({ home, project }) => {
    const skill = installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    void skill;
    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\n');
    for (const scope of ['project', 'all', 'auto']) {
      const res = applyRuPatch(project, { ...OPTS, scope, homeDir: home });
      assert.equal(res.exitCode, 1, scope);
      assert.match(res.report, /не инициализирован Git/i);
    }
    // global — без .git
    assert.equal(applyRuPatch(project, { ...OPTS, scope: 'global', homeDir: home }).ok, true);
    assert.equal(existsSync(join(project, 'openspec/schemas')), false);
  }, { initGit: false });

  // auto без проектного OpenSpec: глобальный патч работает без .git
  withSandbox(({ home, project }) => {
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const res = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(res.ok, true, res.report);
  }, { initGit: false });

  withSandbox(({ home, project }) => {
    const empty = applyRuPatch(project, { ...OPTS, homeDir: home });
    assert.equal(empty.ok, false);
    assert.equal(empty.exitCode, 1);
    assert.match(empty.report, /openspec init/);
    assert.equal(existsSync(join(project, 'openspec')), false);
    assert.equal(existsSync(join(home, '.openspec-ru')), false);

    const bad = applyRuPatch(project, { ...OPTS, scope: 'everything', homeDir: home });
    assert.equal(bad.exitCode, 1);
    assert.match(bad.report, /scope|област/i);
  });
});

test('openspec-ui не создаётся в симлинк-корне и ставится в каталог инструмента, если общего корня нет', () => {
  withSandbox(({ home, project }) => {
    installEnSkill(join(project, '.claude/skills'), 'openspec-explore');
    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.equal(existsSync(join(project, '.claude/skills/openspec-ui/SKILL.md')), true);
    assert.equal(existsSync(join(project, '.agents/skills/openspec-ui')), false);
  });
});

test('eve: allowed-tools удаляется из frontmatter только в каталоге eve', () => {
  withSandbox(({ home, project }) => {
    const ui = join(project, 'agent/skills');
    installEnSkill(ui, 'openspec-explore');
    const res = applyRuPatch(project, { ...OPTS, scope: 'project', homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.doesNotMatch(read(join(project, 'agent/skills/openspec-ui/SKILL.md')), /^allowed-tools:/m);
    assert.doesNotMatch(read(join(ui, 'openspec-explore/SKILL.md')), /^allowed-tools:/m);
  });
});

test('маркерные блоки OPENSPEC:START/END обновляются при наличии шаблона в бандле', () => {
  withSandbox(({ root, home, project }) => {
    const bundleDir = makeStubBundle(root);
    writeFixtureFile(bundleDir, 'AGENTS.md', '<!-- OPENSPEC:START -->\nРусские инструкции.\n<!-- OPENSPEC:END -->\n');
    writeFixtureFile(project, 'AGENTS.md', '# Мой проект\n<!-- OPENSPEC:START -->\nEnglish.\n<!-- OPENSPEC:END -->\nПосле.\n');
    const res = applyRuPatch(project, { ...OPTS, scope: 'project', bundleDir, homeDir: home });
    assert.equal(res.ok, true, res.report);
    assert.deepEqual(res.markers.updated, ['AGENTS.md']);
    assert.equal(
      read(join(project, 'AGENTS.md')),
      '# Мой проект\n<!-- OPENSPEC:START -->\nРусские инструкции.\n<!-- OPENSPEC:END -->\nПосле.\n',
    );
    assert.deepEqual(applyRuPatch(project, { ...OPTS, scope: 'project', bundleDir, homeDir: home }).markers.unchanged, ['AGENTS.md']);
  });
});

test('replaceBetweenMarkers возвращает null, если маркеров нет', () => {
  assert.equal(replaceBetweenMarkers('Текст без маркеров', 'Шаблон'), null);
});

test('CLI: --help, --version и вызов каталога tools/apply/', () => {
  const r1 = invokeNodeCli(DIR_PATH, ['apply', '--help']);
  assert.equal(r1.status, 0);
  assert.match(r1.stdout, new RegExp(META.upstream.tag));
  for (const flag of ['--scope', '--allow-version-mismatch', '--dry-run', '--home']) {
    assert.match(r1.stdout, new RegExp(flag));
  }
  assert.doesNotMatch(r1.stdout, /\/opsx|топ-5/);
  const r2 = invokeNodeCli(CLI_PATH, ['--version']);
  assert.equal(r2.status, 0);
  assert.match(r2.stdout, new RegExp(META.upstream.tag));
});

test('CLI apply: --scope global --home --dry-run ничего не пишет; без dry-run патчит; неверный scope → 1', () => {
  withSandbox(({ root, home, project }) => {
    const skill = join(home, '.agents/skills/openspec-explore/SKILL.md');
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');

    const dry = capture();
    assert.equal(runCliHermetic(root, ['apply', project, '--scope', 'global', '--home', home, '--dry-run'], dry.io), 0);
    assert.match(dry.out, /dry-run/);
    assert.match(read(skill), /^English /m);
    assert.equal(existsSync(join(home, '.openspec-ru')), false);
    assert.equal(existsSync(join(home, '.agents/skills/openspec-ui')), false);

    const real = capture();
    assert.equal(runCliHermetic(root, ['apply', project, '--scope=global', `--home=${home}`], real.io), 0, real.err);
    assert.match(read(skill), CYRILLIC);
    assert.ok(readRuState(home).files[realpathSync(skill)]);

    const bad = capture();
    assert.equal(runCliHermetic(root, ['apply', project, '--scope', 'nope', '--home', home], bad.io), 1);
    assert.match(bad.err, /--scope/);
    const unknown = capture();
    assert.equal(runCliHermetic(root, ['apply', project, '--wat'], unknown.io), 1);
  });
});

test('CLI init без .git блокируется до запуска openspec init', () => {
  withSandbox(({ project }) => {
    const res = invokeNodeCli(CLI_PATH, ['init', '--tools', 'claude', '--scope', 'project'], { cwd: project });
    assert.equal(res.status, 1);
    assert.match(res.stderr, /openspec init.*заблокировано/i);
    assert.equal(existsSync(join(project, 'openspec')), false);
  }, { initGit: false });
});

test('CLI update: блокируется без .git и openspec/, но --scope global не требует проект', () => {
  withSandbox(({ root, project }) => {
    const { env } = makeFakeOpenspec(root);
    const r = invokeNodeCli(CLI_PATH, ['update', project], { env });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /не инициализирован Git/i);
  }, { initGit: false });
  withSandbox(({ root, project }) => {
    const { env } = makeFakeOpenspec(root);
    const r = invokeNodeCli(CLI_PATH, ['update', project], { env });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /не найден каталог openspec/i);
  });
  withSandbox(({ root, home, project }) => {
    const { env } = makeFakeOpenspec(root);
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    const r = invokeNodeCli(CLI_PATH, ['update', project, '--scope', 'global', '--home', home, '--dry-run'], { env });
    assert.equal(r.status, 0, r.stderr);
  }, { initGit: false });
});

test('CLI update: ручные правки останавливают update, чистые скиллы запускают openspec update --force', { skip: process.platform === 'win32' }, () => {
  withSandbox(({ root, home, project }) => {
    const { log, env } = makeFakeOpenspec(root);

    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\n');
    const skill = join(home, '.agents/skills/openspec-explore/SKILL.md');
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    assert.equal(applyRuPatch(project, { ...OPTS, homeDir: home }).ok, true);

    // Чистые RU-файлы → openspec update --force вызван автоматически
    const ok = invokeNodeCli(CLI_PATH, ['update', project, '--home', home], { env });
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(read(log).trim(), 'update --force');

    // Ручная правка → код 1 и openspec update не вызывается
    rmSync(log);
    writeFileSync(skill, `${read(skill)}\nправка\n`, 'utf8');
    const blocked = invokeNodeCli(CLI_PATH, ['update', project, '--home', home], { env });
    assert.equal(blocked.status, 1);
    assert.ok(blocked.stderr.includes(realpathSync(skill)));
    assert.match(blocked.stderr, /--force/);
    assert.equal(existsSync(log), false);

    // --force обходит защиту
    const forced = invokeNodeCli(CLI_PATH, ['update', project, '--home', home, '--force'], { env });
    assert.equal(forced.status, 0, forced.stderr);
    assert.equal(read(log).trim(), 'update --force');
    assert.doesNotMatch(read(skill), /правка/);
  });
});

test('CLI update: проверка правок всегда идёт по scope all, legacy /opsx блокирует без --force', { skip: process.platform === 'win32' }, () => {
  withSandbox(({ root, home, project }) => {
    const { log, env } = makeFakeOpenspec(root);
    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\n');
    const skill = join(home, '.agents/skills/openspec-explore/SKILL.md');
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    assert.equal(applyRuPatch(project, { ...OPTS, homeDir: home }).ok, true);

    // Правка глобального скилла блокирует update даже при --scope project
    writeFileSync(skill, `${read(skill)}\nправка\n`, 'utf8');
    const blocked = invokeNodeCli(CLI_PATH, ['update', project, '--scope', 'project', '--home', home], { env });
    assert.equal(blocked.status, 1);
    assert.ok(blocked.stderr.includes(realpathSync(skill)));
    assert.equal(existsSync(log), false);

    // Вернули чистое состояние; legacy /opsx блокирует
    assert.equal(applyRuPatch(project, { ...OPTS, homeDir: home, scope: 'global' }).ok, true);
    assert.doesNotMatch(read(skill), /правка/);
    const legacyFile = writeFixtureFile(project, '.claude/commands/opsx/apply.md', 'EN\n');
    const legacy = invokeNodeCli(CLI_PATH, ['update', project, '--home', home], { env });
    assert.equal(legacy.status, 1);
    assert.match(legacy.stderr, /legacy/);
    assert.match(legacy.stderr, /\.claude\/commands\/opsx\/apply\.md/);
    assert.equal(existsSync(log), false);

    // Глобальные промпты Codex тоже блокируют
    rmSync(legacyFile);
    writeFixtureFile(home, '.codex/prompts/opsx-new.md', 'EN\n');
    const globalLegacy = invokeNodeCli(CLI_PATH, ['update', project, '--home', home], { env });
    assert.equal(globalLegacy.status, 1);
    assert.match(globalLegacy.stderr, /opsx-new\.md/);
    assert.equal(existsSync(log), false);

    // --force обходит защиту
    const forced = invokeNodeCli(CLI_PATH, ['update', project, '--home', home, '--force'], { env });
    assert.equal(forced.status, 0, forced.stderr);
    assert.equal(read(log).trim(), 'update --force');
  });
});

test('CLI init: мажорное расхождение CLI 1.x блокируется до запуска openspec init', { skip: process.platform === 'win32' }, () => {
  withSandbox(({ root, project }) => {
    const { log } = makeFakeOpenspec(root, '1.16.0');
    const io = capture();
    process.env.OPENSPEC_LOG = log;
    try {
      assert.equal(runCliHermetic(root, ['init', project, '--tools', 'claude'], io.io, '1.16.0'), 1);
    } finally {
      delete process.env.OPENSPEC_LOG;
    }
    assert.match(io.err, /1\.16\.0/);
    assert.match(io.err, /--allow-version-mismatch/);
    assert.equal(existsSync(log), false);
    assert.equal(existsSync(join(project, 'openspec')), false);
  });
});

test('CLI: -h/-v внутри init передаются в openspec init, а на верхнем уровне перехватываются', { skip: process.platform === 'win32' }, () => {
  withSandbox(({ root, project }) => {
    const { log } = makeFakeOpenspec(root);
    process.env.OPENSPEC_LOG = log;
    try {
      const io = capture();
      runCliHermetic(root, ['init', project, '-h'], io.io);
      assert.doesNotMatch(io.out, /Использование:/);
      assert.match(read(log), /init .*-h/);
    } finally {
      delete process.env.OPENSPEC_LOG;
    }
    const top = capture();
    assert.equal(runCliHermetic(root, ['-h'], top.io), 0);
    assert.match(top.out, /Использование:/);
    const ver = capture();
    assert.equal(runCliHermetic(root, ['-v'], ver.io), 0);
    assert.match(ver.out, /openspec-ru \(бандл/);
  });
});

test('CLI: --home с ~ раскрывается и передаётся в HOME/USERPROFILE для openspec', { skip: process.platform === 'win32' }, () => {
  withSandbox(({ root, home, project }) => {
    const binDir = join(root, 'bin');
    mkdirSync(binDir, { recursive: true });
    const fake = join(binDir, 'openspec');
    writeFileSync(fake, '#!/bin/sh\nif [ "$1" = "--version" ]; then echo 2.4.2; exit 0; fi\necho "$HOME|$USERPROFILE" >> "$OPENSPEC_LOG"\nexit 0\n', 'utf8');
    chmodSync(fake, 0o755);
    const log = join(root, 'env.log');
    const env = { PATH: `${binDir}${delimiter}${process.env.PATH}`, OPENSPEC_LOG: log };
    installEnSkill(join(home, '.agents/skills'), 'openspec-explore');
    writeFixtureFile(project, 'openspec/config.yaml', 'schema: spec-driven\n');
    const r = invokeNodeCli(CLI_PATH, ['update', project, '--home', home, '--force'], { env });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(read(log).trim(), `${home}|${home}`);

    // ~/ раскрывается относительно домашнего каталога процесса
    const tildeSkill = join(home, 'alt/.agents/skills/openspec-explore/SKILL.md');
    installEnSkill(join(home, 'alt/.agents/skills'), 'openspec-explore');
    const tilde = invokeNodeCli(CLI_PATH, ['apply', project, '--scope', 'global', '--home', '~/alt'], { env: { ...env, HOME: home } });
    assert.equal(tilde.status, 0, tilde.stderr);
    assert.match(read(tildeSkill), CYRILLIC);
  });
});

test('pullLatestRuntimeFromGithub: major-mismatch не трогает runtime, совместимая версия подтягивается', { skip: process.platform === 'win32' }, () => {
  const gitOk = spawnSync('git', ['--version']).status === 0;
  if (!gitOk) return;
  withSandbox(({ root, home }) => {
    const repo = join(root, 'remote');
    const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, encoding: 'utf8' });
    mkdirSync(repo, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFixtureFile(repo, 'dist-ru/bundle-meta.json', JSON.stringify({ openspecVersion: '3.0.0' }));
    git('add', '-A');
    assert.equal(git('commit', '-q', '-m', 'v3').status, 0);

    const runtimeDir = join(home, '.openspec-ru', 'runtime');
    const mismatch = pullLatestRuntimeFromGithub({ homeDir: home, repoUrl: repo, expectedMajor: 2 });
    assert.deepEqual(mismatch, { updated: false, reason: 'major-mismatch', runtimeDir, bundleDir: null });
    assert.equal(existsSync(runtimeDir), false);

    // Ветка v2 имеет приоритет над main
    git('checkout', '-q', '-b', 'v2');
    writeFixtureFile(repo, 'dist-ru/bundle-meta.json', JSON.stringify({ openspecVersion: '2.9.0' }));
    git('commit', '-q', '-am', 'v2');
    git('checkout', '-q', 'main');
    const ok = pullLatestRuntimeFromGithub({ homeDir: home, repoUrl: repo, expectedMajor: 2 });
    assert.equal(ok.updated, true);
    assert.equal(readBundleMeta(ok.bundleDir).openspecVersion, '2.9.0');

    // Повторный запуск идёт через fetch в уже клонированный runtime; сломанный origin → updated:false
    const again = pullLatestRuntimeFromGithub({ homeDir: home, repoUrl: repo, expectedMajor: 2 });
    assert.equal(again.updated, true);
    spawnSync('git', ['-C', runtimeDir, 'remote', 'set-url', 'origin', join(root, 'missing')]);
    const broken = pullLatestRuntimeFromGithub({ homeDir: home, repoUrl: repo, expectedMajor: 2 });
    assert.equal(broken.updated, false);
    assert.equal(readBundleMeta(ok.bundleDir).openspecVersion, '2.9.0');
  });
});

test('installGlobalCliShim создаёт рабочие шорткаты openspec-ru и не вызывает DEP0190', () => {
  withSandbox(({ home: fakeHome }) => {
    const unixBin = resolve(fakeHome, '.local/bin');
    mkdirSync(unixBin, { recursive: true });

    const unixRes = installGlobalCliShim({ homeDir: fakeHome, platform: 'linux', envPath: `/usr/bin:${unixBin}` });
    assert.equal(unixRes.installed, true);
    assert.equal(unixRes.binDir, unixBin);
    assert.equal(existsSync(resolve(unixBin, 'openspec-ru')), true);
    assert.equal(existsSync(resolve(fakeHome, '.openspec-ru/runtime/tools/apply/cli.mjs')), true);

    const winBin = resolve(fakeHome, 'win-bin');
    mkdirSync(winBin, { recursive: true });
    const winRes = installGlobalCliShim({ homeDir: fakeHome, platform: 'win32', envPath: `C:\\Windows\\System32;${winBin}` });
    assert.equal(winRes.installed, true);
    assert.equal(existsSync(resolve(winBin, 'openspec-ru.cmd')), true);
    assert.equal(existsSync(resolve(winBin, 'openspec-ru.ps1')), true);

    const depCheck = spawnSync(process.execPath, ['--pending-deprecation', CLI_PATH, '--version'], { encoding: 'utf8' });
    assert.equal(depCheck.status, 0);
    assert.doesNotMatch(depCheck.stderr, /DEP0190/);
  });
});
