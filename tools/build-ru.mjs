#!/usr/bin/env node
// Сборочный гейт слоя templates (design D5): кэшированный клон апстрима на
// pinned-commit, overlay ru/** поверх исходников, install + build + generate:skills.
// Падение сборки = отказ валидации слоя templates с выводом компилятора.
// Побочный продукт: канонический бандл v2 в dist-ru/ (skills, schemas, bundle-meta.json)
// для overlay-патчера.
//
// Использование: node tools/build-ru.mjs [--skip-generate]
//
// Env:
//   RU_UPSTREAM_CACHE  каталог кэша клона (default .cache/upstream)
//   RU_UPSTREAM_SEED   локальный репозиторий-донор для быстрого первого клона
//                      (default /tmp/openspec-upstream, если существует)
//   RU_PM              принудительный менеджер пакетов: pnpm | corepack | npm

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ROOT, readManifest } from './lib/manifest.mjs';
import { readUpstream } from './lib/github.mjs';
import { SHARED_SKILLS_DIR, GLOBAL_SHARED_SKILLS_DIR } from './lib/tool-layouts.mjs';
import { UI_SKILL_DIR, writeUiArtifacts } from './web/ui-skill-template.mjs';

const CACHE = resolve(ROOT, process.env.RU_UPSTREAM_CACHE ?? '.cache/upstream');
const DIST_RU = resolve(ROOT, 'dist-ru');
const UPSTREAM_URL = 'https://github.com/Fission-AI/OpenSpec.git';

function git(args, { allowFail = false } = {}) {
  const res = spawnSync('git', args, { cwd: CACHE, encoding: 'utf8' });
  if (res.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(' ')}: код ${res.status}\n${res.stderr ?? ''}`);
  }
  return res;
}

function run(cmd, args, label) {
  console.log(`\n=== ${label}: ${cmd} ${args.join(' ')} ===`);
  const res = spawnSync(cmd, args, {
    cwd: CACHE,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (res.error) throw res.error;
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) {
    console.error(`\nbuild-ru: шаг «${label}» завершился с кодом ${res.status} (вывод компилятора выше).`);
    process.exit(1);
  }
}

function which(cmd) {
  const res = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', [cmd], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  return res.status === 0;
}

/** Менеджер пакетов: pnpm → corepack pnpm → npm (фолбэк фиксируется в выводе). */
function detectPm() {
  const pm = process.env.RU_PM;
  if (pm === 'pnpm' || (!pm && which('pnpm'))) {
    return { cmd: 'pnpm', install: ['install'], run: (s) => ['run', s] };
  }
  if (pm === 'corepack' || (!pm && which('corepack'))) {
    console.log('build-ru: pnpm недоступен, используется «corepack pnpm» (зафиксировать в отчёте).');
    return { cmd: 'corepack', install: ['pnpm', 'install'], run: (s) => ['pnpm', 'run', s] };
  }
  if (pm === 'npm' || !pm) {
    console.log('build-ru: pnpm и corepack недоступны, используется npm (зафиксировать в отчёте).');
    return { cmd: 'npm', install: ['install'], run: (s) => ['run', s] };
  }
  throw new Error(`RU_PM: допустимы pnpm | corepack | npm, получено ${pm}`);
}

function ensureClone(upstream) {
  if (!existsSync(resolve(CACHE, '.git'))) {
    mkdirSync(dirname(CACHE), { recursive: true });
    const seed = process.env.RU_UPSTREAM_SEED
      ?? (existsSync('/tmp/openspec-upstream/.git') ? '/tmp/openspec-upstream' : null);
    const from = seed ?? UPSTREAM_URL;
    console.log(`build-ru: клонирую апстрим в ${CACHE} (источник: ${from})`);
    const res = spawnSync('git', ['clone', '--quiet', from, CACHE], { encoding: 'utf8' });
    if (res.status !== 0) throw new Error(`git clone: ${res.stderr}`);
    git(['remote', 'set-url', 'origin', UPSTREAM_URL]);
  }
  // Тег мог появиться после первого клона; офлайн-повтор допустим, если commit уже есть.
  const have = git(['cat-file', '-t', upstream.commit], { allowFail: true }).status === 0;
  if (!have) {
    console.log(`build-ru: fetch тега ${upstream.tag}`);
    git(['fetch', '--quiet', 'origin', 'tag', upstream.tag]);
  }
  git(['checkout', '--quiet', '--force', '--detach', upstream.commit]);
  // Чистим overlay предыдущего прогона, кроме node_modules (инкрементальный install).
  git(['clean', '-fdxq', '-e', 'node_modules']);
}

function overlay() {
  const manifest = readManifest();
  let count = 0;
  for (const entry of manifest.entries) {
    const ruAbs = resolve(ROOT, entry.ru);
    if (!existsSync(ruAbs)) continue;
    const dest = resolve(CACHE, entry.en);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(ruAbs, dest);
    count++;
    console.log(`overlay: ${entry.ru} -> ${entry.en}`);
  }
  console.log(`build-ru: наложено RU-файлов: ${count}`);
  if (count === 0) {
    console.log('build-ru: переводов нет, сборка проверяет чистый апстрим.');
  }
}

const CYRILLIC = /[А-Яа-яЁё]/;
const OPSX = /opsx[:\-]/i;

async function loadDist(rel) {
  return import(pathToFileURL(resolve(CACHE, 'dist', rel)).href);
}

/** Как generated-fingerprint апстрима: без BOM, переводы строк LF. */
function normalizeLf(content) {
  return content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function sha256(content) {
  return createHash('sha256').update(normalizeLf(content)).digest('hex');
}

/** Файлы подкаталогов skills/<skill>/** (без skills/README.md): { skill: [posix-пути] }, отсортировано. */
function listSkillFiles(skillsRoot) {
  const result = {};
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const abs = resolve(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(abs, relPath);
      else if (entry.isFile()) result[relPath.split('/')[0]].push(relPath.split('/').slice(1).join('/'));
    }
  };
  for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    result[entry.name] = [];
    walk(resolve(skillsRoot, entry.name), entry.name);
  }
  for (const files of Object.values(result)) files.sort();
  return Object.fromEntries(Object.entries(result).sort(([x], [y]) => (x < y ? -1 : 1)));
}

/** SHA-256 нормализованного содержимого: { "<skill>/<relPath>": hex }. */
function fingerprintSkills(skillsRoot, skillFiles) {
  const out = {};
  for (const [skill, files] of Object.entries(skillFiles)) {
    for (const file of files) {
      out[`${skill}/${file}`] = sha256(readFileSync(resolve(skillsRoot, skill, file), 'utf8'));
    }
  }
  return out;
}

/** EN-отпечатки чистого апстрима (до overlay) и тексты их SKILL.md (для Eve-проекции). */
function fingerprintUpstreamSkills() {
  const root = resolve(CACHE, 'skills');
  if (!existsSync(root)) throw new Error('build-ru: каталог skills/ апстрима не найден.');
  const skillFiles = listSkillFiles(root);
  const skillTexts = {};
  for (const [skill, files] of Object.entries(skillFiles)) {
    if (files.includes('SKILL.md')) skillTexts[`${skill}/SKILL.md`] = readFileSync(resolve(root, skill, 'SKILL.md'), 'utf8');
  }
  return { fingerprints: fingerprintSkills(root, skillFiles), skillTexts };
}

/**
 * Отпечатки EN SKILL.md в виде, который апстрим ставит для агента eve (projectSkillText без allowed-tools),
 * и отпечатки всех файлов, сгенерированных выпущенными релизами (released-generated-fingerprints).
 */
async function fingerprintUpstreamExtras(skillTexts) {
  const installer = await loadDist('core/skill-installer.js');
  if (typeof installer.projectSkillText !== 'function') {
    throw new Error('build-ru: dist/core/skill-installer.js не экспортирует projectSkillText.');
  }
  const released = await loadDist('core/shared/released-generated-fingerprints.js');
  if (!Array.isArray(released.RELEASED_GENERATED_FINGERPRINTS) && !(released.RELEASED_GENERATED_FINGERPRINTS instanceof Set)) {
    throw new Error('build-ru: released-generated-fingerprints.js не экспортирует RELEASED_GENERATED_FINGERPRINTS.');
  }
  const enEve = {};
  for (const [key, text] of Object.entries(skillTexts)) {
    enEve[key] = sha256(installer.projectSkillText('eve', normalizeLf(text)));
  }
  return { enEve, released: [...released.RELEASED_GENERATED_FINGERPRINTS].sort() };
}

/** Абсолютный путь внутри $HOME → «~/...» (POSIX); вне $HOME — ошибка (бандл непереносим). */
function toPortableGlobalDir(abs, toolId) {
  if (!abs) return null;
  const norm = abs.replaceAll('\\', '/');
  const home = homedir().replaceAll('\\', '/').replace(/\/$/, '');
  if (norm === home || !norm.startsWith(`${home}/`)) {
    throw new Error(`build-ru: globalSkillsDir инструмента ${toolId} вне домашнего каталога: ${abs}`);
  }
  return `~${norm.slice(home.length)}`;
}

/** Реестр инструментов апстрима: AI_TOOLS + installerAgent, retiredTools. */
async function extractTools() {
  const config = await loadDist('core/config.js');
  const tools = config.AI_TOOLS.map((tool) => {
    const agent = config.installerAgent(tool.value);
    return {
      id: tool.value,
      name: tool.name,
      projectSkillsDir: agent.projectSkillsDir.replaceAll('\\', '/'),
      globalSkillsDir: toPortableGlobalDir(agent.globalSkillsDir, tool.value),
      universal: Boolean(agent.universal),
    };
  });
  const retiredTools = config.RETIRED_TOOLS.map((t) => ({ ...t }));
  return { tools, retiredTools, skillNames: [...config.OPENSPEC_SKILL_NAMES] };
}

/** Валидация dist-ru/skills/**: полнота набора, кириллица в .md, отсутствие /opsx. */
function validateSkills(skillsRoot, skillFiles, expected) {
  const problems = [];
  for (const name of expected) {
    if (!skillFiles[name]?.includes('SKILL.md')) problems.push(`скилл ${name}: нет SKILL.md`);
  }
  for (const [skill, files] of Object.entries(skillFiles)) {
    for (const file of files) {
      const rel = `skills/${skill}/${file}`;
      const text = readFileSync(resolve(skillsRoot, skill, file), 'utf8');
      if (file.endsWith('.md') && !CYRILLIC.test(text)) problems.push(`${rel}: нет русского текста`);
      if (OPSX.test(text)) problems.push(`${rel}: устаревшая ссылка /opsx`);
    }
  }
  if (problems.length) {
    console.error(`build-ru: проверка dist-ru/skills не пройдена:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

/**
 * Канонический бандл v2: dist-ru/skills/** (13 скиллов апстрима + openspec-ui),
 * dist-ru/schemas/**, dist-ru/bundle-meta.json (bundleFormat 2). Slash-команд нет.
 */
async function buildBundle(upstream, fingerprintsEn, extras) {
  const skillsSrc = resolve(CACHE, 'skills');
  if (!existsSync(skillsSrc)) {
    console.error('build-ru: каталог skills/ не найден после generate:skills.');
    process.exit(1);
  }
  const version = JSON.parse(readFileSync(resolve(CACHE, 'package.json'), 'utf8')).version;
  const { tools, retiredTools, skillNames } = await extractTools();

  rmSync(DIST_RU, { recursive: true, force: true });
  const skillsDest = resolve(DIST_RU, 'skills');
  mkdirSync(skillsDest, { recursive: true });
  for (const entry of readdirSync(skillsSrc, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      cpSync(resolve(skillsSrc, entry.name), resolve(skillsDest, entry.name), { recursive: true });
    }
  }
  const uiFiles = writeUiArtifacts(DIST_RU, version);
  const schemasSrc = resolve(CACHE, 'schemas');
  if (existsSync(schemasSrc)) cpSync(schemasSrc, resolve(DIST_RU, 'schemas'), { recursive: true });

  const skills = [...skillNames, UI_SKILL_DIR];
  const skillFiles = listSkillFiles(skillsDest);
  validateSkills(skillsDest, skillFiles, skills);

  const rootPkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  const meta = {
    bundleFormat: 2,
    bundleVersion: 'v' + rootPkg.version,
    upstream: { repo: upstream.repo, tag: upstream.tag, commit: upstream.commit },
    openspecVersion: version,
    sharedSkillsDir: SHARED_SKILLS_DIR,
    globalSharedSkillsDir: GLOBAL_SHARED_SKILLS_DIR,
    skills,
    skillFiles,
    fingerprints: {
      en: fingerprintsEn,
      enEve: extras.enEve,
      released: extras.released,
      ru: fingerprintSkills(skillsDest, skillFiles),
    },
    tools,
    retiredTools,
  };
  writeFileSync(resolve(DIST_RU, 'bundle-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(
    `build-ru: бандл v2: ${skills.length} скиллов, ${Object.keys(meta.fingerprints.ru).length} файлов, `
    + `${uiFiles.length} UI-файлов, ${tools.length} инструментов, schemas, bundle-meta.json`,
  );
}

async function main() {

  const skipGenerate = process.argv.includes('--skip-generate');
  const upstream = readUpstream();
  console.log(`build-ru: апстрим ${upstream.repo} @ ${upstream.tag} (${upstream.commit.slice(0, 12)})`);

  ensureClone(upstream);
  const { fingerprints: fingerprintsEn, skillTexts } = fingerprintUpstreamSkills();
  overlay();

  const pm = detectPm();
  run(pm.cmd, pm.install, 'install');
  run(pm.cmd, pm.run('build'), 'build');
  if (!skipGenerate) {
    run(pm.cmd, pm.run('generate:skills'), 'generate:skills');
    await buildBundle(upstream, fingerprintsEn, await fingerprintUpstreamExtras(skillTexts));
  }
  console.log('\nbuild-ru: сборочный гейт пройден.');
}

await main();
