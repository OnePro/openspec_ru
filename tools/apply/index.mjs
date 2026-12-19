// Программное ядро патчера openspec-ru (OpenSpec v2).
// Находит установленные OpenSpec-скиллы в глобальных (~/.agents/skills, каталоги
// агентов) и проектных корнях, разворачивает симлинки, идемпотентно заменяет
// файлы встроенных скиллов (включая references/*.md роутера `openspec`) русскими
// версиями из бандла dist-ru/, а также обновляет openspec/schemas и контекст
// openspec/config.yaml проекта.

import { createHash } from 'node:crypto';
import { accessSync, chmodSync, constants, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { delimiter, dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SKILL_FILE } from '../lib/tool-layouts.mjs';
import { parseYaml } from '../lib/yaml.mjs';
import { UI_SKILL_DIR } from '../web/ui-skill-template.mjs';

const APPLY_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(APPLY_DIR, '../..');
export const DEFAULT_BUNDLE_DIR = resolve(REPO_ROOT, 'dist-ru');
export const GITHUB_REPO_URL = 'https://github.com/OnePro/openspec_ru.git';

export const OPENSPEC_MARKERS = Object.freeze({
  start: '<!-- OPENSPEC:START -->',
  end: '<!-- OPENSPEC:END -->',
});

export const VALID_SCOPES = Object.freeze(['auto', 'global', 'project', 'all']);

const IGNORED_DOT_DIRS = new Set(['.git', '.cache', '.vscode', '.idea']);

/** Как generated-fingerprint апстрима: без BOM, переводы строк LF. */
export function normalizeLf(text) {
  return String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function isFile(absPath) {
  try {
    return statSync(absPath).isFile();
  } catch {
    return false;
  }
}

function isDir(absPath) {
  try {
    return statSync(absPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Извлекает `MAJOR.MINOR` из версии (`'v1.15.2'` → `'1.15'`, `'1.15.0'` → `'1.15'`).
 * Возвращает null, если версия не похожа на `X.Y[.Z]`.
 */
export function majorMinor(ver) {
  const m = String(ver ?? '').replace(/^v/, '').match(/^(\d+)\.(\d+)/);
  return m ? `${m[1]}.${m[2]}` : null;
}

/** Читает метаданные бандла dist-ru/bundle-meta.json. */
export function readBundleMeta(bundleDir = DEFAULT_BUNDLE_DIR) {
  const metaPath = resolve(bundleDir, 'bundle-meta.json');
  if (!isFile(metaPath)) {
    throw new Error(`Не найден файл метаданных бандла: ${metaPath}`);
  }
  return JSON.parse(readFileSync(metaPath, 'utf8'));
}

function quoteWinArg(arg) {
  const s = String(arg);
  if (!/[\s"&|<>^()]/.test(s)) return s;
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Ищет исполняемый файл `openspec` в PATH (кроссплатформенно: Windows/macOS/Linux).
 */
export function findOpenspecInPath(envPath = process.env.PATH, platform = process.platform) {
  const sep = platform === 'win32' ? ';' : delimiter;
  const dirs = (envPath || '').split(sep).filter(Boolean);
  const exts = platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const d of dirs) {
    for (const ext of exts) {
      const candidate = join(d, `openspec${ext}`);
      if (isFile(candidate)) return candidate;
    }
  }
  return null;
}

/**
 * Вызывает `openspec` без использования `shell: true` с массивом аргументов
 * (устраняет Node.js DEP0190 DeprecationWarning на Windows, macOS и Linux).
 */
export function spawnOpenspec(args = [], options = {}) {
  if (process.platform === 'win32') {
    const bin = findOpenspecInPath();
    if (!bin) {
      return { status: 127, stdout: '', stderr: 'openspec not found in PATH' };
    }
    if (/\.(cmd|bat)$/i.test(bin)) {
      const comspec = process.env.ComSpec || 'cmd.exe';
      const cmdLine = `"${[bin, ...args].map(quoteWinArg).join(' ')}"`;
      return spawnSync(comspec, ['/d', '/s', '/c', cmdLine], {
        ...options,
        shell: false,
        windowsVerbatimArguments: true,
      });
    }
    return spawnSync(bin, args, { ...options, shell: false });
  }
  return spawnSync('openspec', args, { ...options, shell: false });
}

/**
 * Определяет установленную версию openspec CLI (или возвращает null, если CLI недоступен).
 */
export function detectInstalledOpenspecVersion() {
  try {
    const res = spawnOpenspec(['--version'], {
      encoding: 'utf8',
      timeout: 5000,
    });
    if (res.status !== 0 || !res.stdout) return null;
    const match = res.stdout.trim().match(/v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Подтягивает свежий коммит `OnePro/openspec_ru` с GitHub прямо в `~/.openspec-ru/runtime/`,
 * чтобы команда `update` никогда не зависела от закэшированной папки `_npx`.
 *
 * Предпочитается ветка `v<expectedMajor>` (если есть на origin), иначе `main`. Перед заменой
 * runtime проверяется мажорная версия `dist-ru/bundle-meta.json` полученного коммита; при
 * расхождении runtime не трогается: `{ updated: false, reason: 'major-mismatch' }`.
 * Любая ошибка git (fetch/reset/clone) даёт `updated: false`.
 */
export function pullLatestRuntimeFromGithub(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const repoUrl = options.repoUrl ?? GITHUB_REPO_URL;
  const runtimeDir = resolve(homeDir, '.openspec-ru', 'runtime');
  const expectedMajor = options.expectedMajor ?? majorVersion(readBundleMeta().openspecVersion);
  const failed = (reason) => ({ updated: false, reason, runtimeDir, bundleDir: null });
  const git = (args, timeout) =>
    spawnSync('git', ['-c', 'core.autocrlf=false', ...args], { encoding: 'utf8', timeout });
  const succeeded = (res) => !res.error && res.status === 0;
  const parseMajor = (text) => {
    try {
      return majorVersion(JSON.parse(text).openspecVersion);
    } catch {
      return null;
    }
  };
  const branchOf = (lsRes) => (lsRes.stdout?.trim() ? `v${expectedMajor}` : 'main');

  try {
    mkdirSync(dirname(runtimeDir), { recursive: true });
    if (isDir(resolve(runtimeDir, '.git'))) {
      const lsRes = git(['-C', runtimeDir, 'ls-remote', '--heads', 'origin', `v${expectedMajor}`], 20000);
      if (!succeeded(lsRes)) return failed('fetch-failed');
      const branch = branchOf(lsRes);
      if (!succeeded(git(['-C', runtimeDir, 'fetch', '--depth', '1', 'origin', branch], 20000))) {
        return failed('fetch-failed');
      }
      const metaRes = git(['-C', runtimeDir, 'show', 'FETCH_HEAD:dist-ru/bundle-meta.json'], 10000);
      if (!succeeded(metaRes)) return failed('no-bundle');
      if (parseMajor(metaRes.stdout) !== expectedMajor) return failed('major-mismatch');
      if (!succeeded(git(['-C', runtimeDir, 'reset', '--hard', 'FETCH_HEAD'], 10000))) {
        return failed('reset-failed');
      }
      return { updated: true, runtimeDir, bundleDir: resolve(runtimeDir, 'dist-ru') };
    }

    // Если в runtime ещё нет git-клона — клонируем с GitHub во временную папку и заменяем
    const lsRes = git(['ls-remote', '--heads', repoUrl, `v${expectedMajor}`], 20000);
    if (!succeeded(lsRes)) return failed('clone-failed');
    const branch = branchOf(lsRes);
    const tmpClone = resolve(homeDir, '.openspec-ru', `runtime-tmp-${Date.now()}`);
    try {
      const cloneRes = git(
        ['clone', '--depth', '1', ...(branch === 'main' ? [] : ['--branch', branch]), repoUrl, tmpClone],
        30000,
      );
      if (!succeeded(cloneRes) || !isFile(resolve(tmpClone, 'dist-ru', 'bundle-meta.json'))) {
        return failed('clone-failed');
      }
      if (parseMajor(readFileSync(resolve(tmpClone, 'dist-ru', 'bundle-meta.json'), 'utf8')) !== expectedMajor) {
        return failed('major-mismatch');
      }
      cpSync(tmpClone, runtimeDir, { recursive: true, force: true });
    } finally {
      rmSync(tmpClone, { recursive: true, force: true });
    }
    return { updated: true, runtimeDir, bundleDir: resolve(runtimeDir, 'dist-ru') };
  } catch {
    // При отсутствии сети продолжаем с локальным бандлом
    return failed('error');
  }
}

/**
 * Устанавливает глобальный рантайм в `~/.openspec-ru/runtime/` и создаёт шорткат `openspec-ru`
 * в доступной на запись директории из PATH (на Windows, macOS и Linux), чтобы после
 * первого запуска через `npx` команда `openspec-ru start web` работала напрямую.
 */
export function installGlobalCliShim(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const platform = options.platform ?? process.platform;
  const envPath = options.envPath ?? process.env.PATH ?? '';
  const sourceRoot = options.sourceRoot ?? REPO_ROOT;

  const runtimeDir = resolve(homeDir, '.openspec-ru', 'runtime');
  try {
    mkdirSync(runtimeDir, { recursive: true });
    if (resolve(sourceRoot) !== runtimeDir) {
      for (const item of ['tools', 'dist-ru', 'package.json', 'upstream.json']) {
        const src = resolve(sourceRoot, item);
        if (existsSync(src)) {
          cpSync(src, resolve(runtimeDir, item), { recursive: true, force: true });
        }
      }
    }
  } catch {
    return { installed: false, binDir: null, runtimeDir };
  }

  const sep = platform === 'win32' ? ';' : ':';
  const pathDirs = envPath.split(sep).map((d) => d.trim()).filter(Boolean);
  const candidates = [];

  const openspecBin = findOpenspecInPath(envPath, platform);
  if (openspecBin) {
    candidates.push(dirname(openspecBin));
  }
  if (platform === 'win32') {
    if (process.env.APPDATA) {
      candidates.push(join(process.env.APPDATA, 'npm'));
    }
  } else {
    candidates.push(join(homeDir, '.local', 'bin'));
  }
  for (const d of pathDirs) {
    if (d.startsWith(homeDir) && !candidates.includes(d)) {
      candidates.push(d);
    }
  }

  let targetBinDir = null;
  for (const dir of candidates) {
    try {
      if (!isDir(dir)) continue;
      accessSync(dir, constants.W_OK);
      targetBinDir = dir;
      break;
    } catch {
      // Переходим к следующему кандидату
    }
  }

  if (!targetBinDir) {
    return { installed: false, binDir: null, runtimeDir };
  }

  const cliEntryPosix = '$HOME/.openspec-ru/runtime/tools/apply/cli.mjs';
  const shContent = `#!/usr/bin/env sh\nexec node "${cliEntryPosix}" "$@"\n`;

  try {
    const shPath = join(targetBinDir, 'openspec-ru');
    writeFileSync(shPath, shContent, 'utf8');
    try {
      chmodSync(shPath, 0o755);
    } catch {
      // На Windows chmod может игнорироваться
    }

    if (platform === 'win32') {
      const cmdContent = `@echo off\r\nnode "%USERPROFILE%\\.openspec-ru\\runtime\\tools\\apply\\cli.mjs" %*\r\n`;
      const ps1Content = `#!/usr/bin/env pwsh\r\n& node "$HOME/.openspec-ru/runtime/tools/apply/cli.mjs" @args\r\nexit $LASTEXITCODE\r\n`;
      writeFileSync(join(targetBinDir, 'openspec-ru.cmd'), cmdContent, 'utf8');
      writeFileSync(join(targetBinDir, 'openspec-ru.ps1'), ps1Content, 'utf8');
    }
    return { installed: true, binDir: targetBinDir, runtimeDir };
  } catch {
    return { installed: false, binDir: null, runtimeDir };
  }
}

/**
 * Обновляет содержимое между маркерами <!-- OPENSPEC:START --> и <!-- OPENSPEC:END -->,
 * сохраняя сами маркеры и весь текст вне их байт-в-байт.
 */
export function replaceBetweenMarkers(fileContent, ruTemplateContent) {
  const { start, end } = OPENSPEC_MARKERS;
  const startIdx = fileContent.indexOf(start);
  if (startIdx === -1) return null;
  const endIdx = fileContent.indexOf(end, startIdx + start.length);
  if (endIdx === -1) return null;

  let ruInner;
  const tplStart = ruTemplateContent.indexOf(start);
  const tplEnd = tplStart !== -1 ? ruTemplateContent.indexOf(end, tplStart + start.length) : -1;
  if (tplStart !== -1 && tplEnd !== -1) {
    ruInner = ruTemplateContent.slice(tplStart + start.length, tplEnd);
  } else {
    ruInner = `\n${normalizeLf(ruTemplateContent).trim()}\n`;
  }

  return (
    fileContent.slice(0, startIdx + start.length) +
    ruInner +
    fileContent.slice(endIdx)
  );
}


/**
 * Извлекает мажорную версию (`'v2.4.1'` → `2`). Возвращает null, если версия не распознана.
 */
export function majorVersion(ver) {
  const m = String(ver ?? '').replace(/^v/, '').match(/^(\d+)(?:\.|$)/);
  return m ? Number(m[1]) : null;
}

const GENERATED_VERSION_RE =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function expandHome(p, homeDir) {
  if (p === '~') return homeDir;
  if (p.startsWith('~/')) return join(homeDir, p.slice(2));
  return p;
}

function isSymlink(absPath) {
  try {
    return lstatSync(absPath).isSymbolicLink();
  } catch {
    return false;
  }
}

/** Удаляет поле `allowed-tools` из YAML frontmatter (для агента eve, как в апстриме). */
function stripAllowedToolsFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---(\n|$)/);
  if (!m) return text;
  const out = [];
  let skipping = false;
  for (const line of m[1].split('\n')) {
    if (/^allowed-tools\s*:/.test(line)) {
      skipping = true;
      continue;
    }
    if (skipping && /^(\s+|- )/.test(line)) continue;
    skipping = false;
    out.push(line);
  }
  return `---\n${out.join('\n')}\n---${m[2]}${text.slice(m[0].length)}`;
}

/**
 * Корень принадлежит исключительно агенту eve (каталог из bundle-meta.tools, сейчас `agent/skills`),
 * а не общему .agents/skills.
 */
function isEveRoot(root) {
  return root.toolIds.length > 0 && root.toolIds.every((id) => id === 'eve');
}

/** Каталог скилла лежит прямо в корне eve (а не симлинком на общий .agents/skills). */
function isEveSkillDir({ root, rootReal, realSkillDir }) {
  return isEveRoot(root) && dirname(realSkillDir) === rootReal;
}

/** Читает состояние RU-патча из `<home>/.openspec-ru/state.json` (никогда не трогает .skill-lock.json). */
export function readRuState(homeDir = os.homedir()) {
  try {
    const parsed = JSON.parse(readFileSync(join(homeDir, '.openspec-ru', 'state.json'), 'utf8'));
    if (parsed && typeof parsed === 'object') {
      return { ...parsed, files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {} };
    }
  } catch {
    // Нет файла или он повреждён — начинаем с пустого состояния
  }
  return { files: {} };
}

export function writeRuState(homeDir = os.homedir(), state = { files: {} }) {
  const stateFile = join(homeDir, '.openspec-ru', 'state.json');
  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  return stateFile;
}

/** Значение skillsScope без хвостового `# комментария` и кавычек: 'global' | 'project' | undefined. */
function parseScalarScope(value) {
  if (typeof value !== 'string') return undefined;
  const bare = value.replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2');
  return bare === 'global' || bare === 'project' ? bare : undefined;
}

/** Читает и разбирает openspec/config.yaml (или config.yml) проекта; null, если файла нет. */
function readProjectConfig(targetDir) {
  for (const name of ['config.yaml', 'config.yml']) {
    const abs = join(targetDir, 'openspec', name);
    if (!isFile(abs)) continue;
    const text = normalizeLf(readFileSync(abs, 'utf8'));
    let parsed = null;
    let parseError = null;
    try {
      parsed = parseYaml(text);
    } catch (err) {
      parseError = err.message;
    }
    const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    let skillsScope = parseScalarScope(obj.skillsScope);
    let preset = obj.preset;
    if (parseError) {
      // Упрощённый парсер не понял синтаксис (flow-map и т.п.): ищем ключи построчно без комментариев
      const stripped = text.split('\n').map((l) => (/^\s*#/.test(l) ? '' : l)).join('\n');
      skillsScope = stripped.match(/^skillsScope:[ \t]*["']?(global|project)\b/m)?.[1];
      preset = /^preset[ \t]*:/m.test(stripped) ? '(не разобран)' : undefined;
    }
    return {
      abs,
      rel: `openspec/${name}`,
      text,
      parseError,
      skillsScope,
      preset,
      context: typeof obj.context === 'string' ? obj.context : undefined,
    };
  }
  return null;
}

/**
 * Короткий отпечаток сгенерированного файла, как fingerprintGeneratedContent апстрима:
 * без BOM и CRLF, валидный semver в `generatedBy:` frontmatter заменён на «<generated-version>».
 */
export function fingerprintReleasedContent(content) {
  const normalized = normalizeLf(content);
  const frontmatter = normalized.match(/^---\n[\s\S]*?\n---(?:\n|$)/)?.[0];
  let text = normalized;
  if (frontmatter) {
    const versionLine = /^([ \t]*generatedBy:[ \t]*)(?:"([^"\n]+)"|'([^'\n]+)'|([^\s"'#]+))[ \t]*$/m;
    const replaced = frontmatter.replace(versionLine, (line, prefix, dq, sq, bare) => {
      const version = dq ?? sq ?? bare;
      return version && GENERATED_VERSION_RE.test(version) ? `${prefix}"<generated-version>"` : line;
    });
    text = replaced + normalized.slice(frontmatter.length);
  }
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

/** Корни скиллов: { scopeKind, label, absDir, toolIds }, глобальные и проектные. */
function buildSkillRoots(meta, targetDir, homeDir) {
  const tools = Array.isArray(meta.tools) ? meta.tools : [];
  const make = (scopeKind, shared, pick, toAbs) => {
    const map = new Map();
    const add = (label, toolId) => {
      if (!label) return;
      const absDir = toAbs(label);
      let root = map.get(absDir);
      if (!root) {
        root = { scopeKind, label, absDir, toolIds: [] };
        map.set(absDir, root);
      }
      if (toolId && !root.toolIds.includes(toolId)) root.toolIds.push(toolId);
    };
    add(shared);
    for (const tool of tools) add(pick(tool), tool.id);
    return [...map.values()];
  };
  return {
    global: make(
      'global',
      meta.globalSharedSkillsDir || '~/.agents/skills',
      (t) => t.globalSkillsDir,
      (p) => resolve(expandHome(p, homeDir)),
    ),
    project: make(
      'project',
      meta.sharedSkillsDir || '.agents/skills',
      (t) => t.projectSkillsDir,
      (p) => resolve(targetDir, p),
    ),
  };
}

function resolveScopeFlags(scope, config) {
  if (scope === 'global') return { includeGlobal: true, includeProject: false };
  if (scope === 'project') return { includeGlobal: false, includeProject: true };
  if (scope === 'all') return { includeGlobal: true, includeProject: true };
  if (config?.skillsScope === 'project') return { includeGlobal: false, includeProject: true };
  return { includeGlobal: true, includeProject: true };
}

/** Найденные установленные скиллы (по точному имени каталога) с разрешёнными симлинками. */
function listInstalledSkills(roots, knownSkills, warnings) {
  const found = [];
  for (const root of roots) {
    if (!isDir(root.absDir)) continue;
    let rootReal;
    let entries;
    try {
      rootReal = realpathSync(root.absDir);
      entries = readdirSync(root.absDir).sort();
    } catch {
      continue;
    }
    for (const dirName of entries) {
      if (!knownSkills.has(dirName)) continue;
      const skillAbs = join(root.absDir, dirName);
      let realSkillDir;
      try {
        const st = lstatSync(skillAbs);
        if (!st.isSymbolicLink() && !st.isDirectory()) continue;
        realSkillDir = realpathSync(skillAbs);
      } catch {
        warnings.push(`Предупреждение: битый симлинк скилла пропущен: ${skillAbs}`);
        continue;
      }
      if (!isDir(realSkillDir) || !isFile(join(realSkillDir, SKILL_FILE))) continue;
      found.push({ root, rootReal, dirName, skillAbs, realSkillDir });
    }
  }
  return found;
}

function expectedSkillFiles(meta, skill) {
  const files = meta.skillFiles?.[skill];
  return Array.isArray(files) && files.length > 0 ? files : [SKILL_FILE];
}

/**
 * Проверяет установленные файлы встроенных скиллов на ручные правки: каждый файл должен
 * совпасть с EN/RU-отпечатком бандла или с хэшем, записанным в ~/.openspec-ru/state.json.
 */
export function inspectSkillEdits({
  targetDir = process.cwd(),
  scope = 'auto',
  bundleDir = DEFAULT_BUNDLE_DIR,
  homeDir = os.homedir(),
} = {}) {
  const projectDir = resolve(targetDir);
  const meta = readBundleMeta(resolve(bundleDir));
  const state = readRuState(homeDir);
  const config = isDir(projectDir) ? readProjectConfig(projectDir) : null;
  const { includeGlobal, includeProject } = resolveScopeFlags(scope, config);
  const allRoots = buildSkillRoots(meta, projectDir, homeDir);
  const roots = [
    ...(includeGlobal ? allRoots.global : []),
    ...(includeProject ? allRoots.project : []),
  ];
  const builtin = new Set(meta.skills.filter((s) => s !== UI_SKILL_DIR));
  const releasedSet = new Set(meta.fingerprints?.released ?? []);
  const modifiedFiles = [];
  const visited = new Set();
  let checkedCount = 0;

  for (const item of listInstalledSkills(roots, builtin, [])) {
    for (const relFile of expectedSkillFiles(meta, item.dirName)) {
      const abs = join(item.realSkillDir, relFile);
      if (!existsSync(abs)) continue;
      const realFile = realpathSync(abs);
      if (visited.has(realFile)) continue;
      visited.add(realFile);
      checkedCount++;
      const raw = readFileSync(realFile, 'utf8');
      const hash = sha256(normalizeLf(raw));
      const key = `${item.dirName}/${relFile}`;
      const known =
        meta.fingerprints?.en?.[key] === hash ||
        meta.fingerprints?.enEve?.[key] === hash ||
        meta.fingerprints?.ru?.[key] === hash ||
        state.files?.[realFile] === hash ||
        releasedSet.has(fingerprintReleasedContent(raw));
      if (!known) modifiedFiles.push(realFile);
    }
  }
  return { clean: modifiedFiles.length === 0, modifiedFiles, checkedCount };
}

const OPSX_SUBDIRS = ['commands', 'command', 'prompts', 'workflows'];

/**
 * Ищет legacy-артефакты OpenSpec v1 (файлы команд `/opsx:*` и каталоги выведенных
 * из поддержки инструментов). Только читает; ничего не изменяет и не удаляет.
 * Возвращает [{ id, name, dirs, files, retired, successorName? }].
 */
export function detectLegacyV1Artifacts(projectDir, meta = readBundleMeta(), { homeDir } = {}) {
  const byKey = new Map();
  const add = (key, info, dirName, relFile) => {
    let entry = byKey.get(key);
    if (!entry) {
      entry = { ...info, dirs: [], files: [] };
      byKey.set(key, entry);
    }
    if (!entry.dirs.includes(dirName)) entry.dirs.push(dirName);
    if (relFile && !entry.files.includes(relFile)) entry.files.push(relFile);
  };

  const retired = new Map();
  for (const t of meta?.retiredTools ?? []) {
    if (t?.folder) retired.set(t.folder, t);
  }

  // Глобальные промпты Codex: `openspec update --force` удаляет их без проверки правок
  const codexPrompts = homeDir ? join(homeDir, '.codex', 'prompts') : null;
  if (codexPrompts && isDir(codexPrompts)) {
    const info = { id: 'codex-global', name: '~/.codex/prompts', retired: false };
    for (const f of readdirSync(codexPrompts).sort()) {
      if (/^opsx-.*\.md$/.test(f) && isFile(join(codexPrompts, f))) {
        add('opsx:global-codex', info, '~/.codex/prompts', posix.join('~/.codex/prompts', f));
      }
    }
  }

  for (const dirName of projectDir && isDir(projectDir) ? readdirSync(projectDir).sort() : []) {
    if (!dirName.startsWith('.') || IGNORED_DOT_DIRS.has(dirName)) continue;
    const dirAbs = join(projectDir, dirName);
    if (!isDir(dirAbs)) continue;

    const ret = retired.get(dirName);
    if (ret) {
      add(`retired:${ret.id}`, {
        id: ret.id,
        name: ret.name ?? ret.id,
        retired: true,
        successorName: ret.successorName ?? ret.successor,
      }, dirName, null);
    }

    for (const sub of OPSX_SUBDIRS) {
      const subAbs = join(dirAbs, sub);
      if (!isDir(subAbs)) continue;
      const info = { id: dirName.replace(/^\./, ''), name: dirName, retired: false };
      const opsxAbs = join(subAbs, 'opsx');
      if (isDir(opsxAbs)) {
        for (const f of readdirSync(opsxAbs).sort()) {
          if (isFile(join(opsxAbs, f))) add(`opsx:${dirName}`, info, dirName, posix.join(dirName, sub, 'opsx', f));
        }
      }
      for (const f of readdirSync(subAbs).sort()) {
        if (f.startsWith('opsx-') && isFile(join(subAbs, f))) {
          add(`opsx:${dirName}`, info, dirName, posix.join(dirName, sub, f));
        }
      }
    }
  }

  return [...byKey.values()].map((e) => ({ ...e, files: e.files.sort() }));
}

/** Совместимый алиас прежнего API. */
export function detectUnsupportedTools(projectDir, meta) {
  return detectLegacyV1Artifacts(projectDir, meta);
}

const RU_CONTEXT_RE = /Russian|Русск|русск/;
export const CONTEXT_SNIPPET =
  'context: |\n  Language: Russian\n  All artifacts must be written in Russian.\n' +
  '  Keep OpenSpec structural headings and SHALL/MUST keywords in English.\n';

/** Вставляет русский context после строки schema:/preset: (или в конец), сохраняя остальной текст. */
function insertRussianContext(text) {
  const lines = text.split('\n');
  const idx = lines.findIndex((l) => /^(schema|preset)\s*:/.test(l));
  const snippet = CONTEXT_SNIPPET.replace(/\n$/, '').split('\n');
  if (idx === -1) {
    const base = text.endsWith('\n') || text === '' ? text : `${text}\n`;
    return `${base}${CONTEXT_SNIPPET}`;
  }
  let end = idx;
  while (end + 1 < lines.length && /^(\s+\S|- )/.test(lines[end + 1])) end++;
  lines.splice(end + 1, 0, ...snippet);
  return lines.join('\n');
}

function listFilesRecursive(dir, prefix = '') {
  const out = [];
  for (const entry of readdirSync(dir).sort()) {
    const rel = prefix ? posix.join(prefix, entry) : entry;
    const abs = join(dir, entry);
    if (isDir(abs)) out.push(...listFilesRecursive(abs, rel));
    else if (isFile(abs)) out.push(rel);
  }
  return out;
}

/**
 * Применяет русскоязычные артефакты OpenSpec v2 к глобальным и проектным скиллам.
 *
 * @param {string} projectDir Целевой каталог проекта
 * @param {object} [options]
 * @param {boolean} [options.dryRun=false] Не записывать изменения на диск
 * @param {'auto'|'global'|'project'|'all'} [options.scope='auto'] Область применения
 * @param {string} [options.bundleDir] Путь к бандлу dist-ru/
 * @param {string} [options.homeDir] Домашний каталог (для глобальных скиллов и state.json)
 * @param {string|null} [options.installedVersion] Версия установленного openspec CLI (для тестов)
 * @param {boolean} [options.allowVersionMismatch=false] Разрешить расхождение мажорной версии
 */
export function applyRuPatch(projectDir, options = {}) {
  const targetDir = resolve(projectDir ?? process.cwd());
  const dryRun = Boolean(options.dryRun);
  const scope = options.scope ?? 'auto';
  const bundleDir = resolve(options.bundleDir ?? DEFAULT_BUNDLE_DIR);
  const homeDir = resolve(options.homeDir ?? os.homedir());
  const allowVersionMismatch = Boolean(options.allowVersionMismatch);
  const meta = readBundleMeta(bundleDir);

  const bundleTag = meta.upstream?.tag ?? `v${meta.openspecVersion}`;
  const expectedVersion = meta.openspecVersion ?? bundleTag.replace(/^v/, '');
  const installedVersion =
    options.installedVersion !== undefined ? options.installedVersion : detectInstalledOpenspecVersion();

  const warnings = [];
  const messages = [];
  let versionMismatch = null;
  const header = `openspec-ru: бандл ${bundleTag} (OpenSpec ${expectedVersion})${dryRun ? ' [режим --dry-run, без записи на диск]' : ''}`;

  const emptyResult = () => ({
    projectDir: targetDir,
    dryRun,
    scope,
    effectiveScope: null,
    bundleVersion: bundleTag,
    openspecVersion: expectedVersion,
    installedOpenspecVersion: installedVersion,
    versionMismatch,
    roots: [],
    skills: { updated: [], unchanged: [] },
    markers: { updated: [], unchanged: [] },
    schemas: { updated: [], unchanged: [], skippedBecausePreset: false },
    configUpdated: false,
    bonus: { updated: [], unchanged: [] },
    legacy: [],
    unsupportedTools: [],
    totalUpdated: 0,
    totalUnchanged: 0,
    allUpToDate: false,
  });
  const fail = (msg) => {
    messages.push(msg);
    return {
      ok: false,
      exitCode: 1,
      ...emptyResult(),
      warnings,
      messages,
      report: [header, ...warnings, msg].join('\n'),
    };
  };

  if (!VALID_SCOPES.includes(scope)) {
    return fail(`Некорректная область применения: «${scope}». Допустимые значения: ${VALID_SCOPES.join(', ')}.`);
  }

  if (installedVersion) {
    const cleanInstalled = String(installedVersion).replace(/^v/, '');
    const installedMajor = majorVersion(cleanInstalled);
    const expectedMajor = majorVersion(expectedVersion);
    if (installedMajor !== null && expectedMajor !== null && installedMajor !== expectedMajor) {
      versionMismatch = { installed: cleanInstalled, bundle: expectedVersion, bundleTag, major: true };
      if (!allowVersionMismatch) {
        return fail(
          `Несовместимые мажорные версии: установлен OpenSpec CLI ${cleanInstalled}, а бандл собран для ${expectedVersion}. ` +
            `Обновите CLI командой «openspec update» (npm i -g @fission-ai/openspec@latest) либо для OpenSpec 1.x используйте ` +
            `«npx github:OnePro/openspec_ru#v1.16.0». Чтобы всё равно применить бандл, добавьте --allow-version-mismatch.`,
        );
      }
      warnings.push(
        `Предупреждение: мажорная версия OpenSpec CLI (${cleanInstalled}) отличается от версии бандла (${bundleTag}); применяется из-за --allow-version-mismatch.`,
      );
    } else if (majorMinor(cleanInstalled) !== majorMinor(expectedVersion)) {
      versionMismatch = { installed: cleanInstalled, bundle: expectedVersion, bundleTag, major: false };
      warnings.push(
        `Предупреждение: версия установленного OpenSpec CLI (v${cleanInstalled}) отличается от версии бандла (${bundleTag}).`,
      );
    }
  }

  const targetExists = isDir(targetDir);
  if (!targetExists && scope !== 'global') {
    return fail(`Каталог проекта не найден: ${targetDir}. Сначала создайте проект и выполните «openspec init».`);
  }

  const config = targetExists ? readProjectConfig(targetDir) : null;
  if (config?.parseError) {
    warnings.push(`Предупреждение: не удалось разобрать ${config.rel} (${config.parseError}); skillsScope и preset определены построчно.`);
  }
  const { includeGlobal, includeProject } = resolveScopeFlags(scope, config);
  const allRoots = buildSkillRoots(meta, targetDir, homeDir);
  const globalPaths = new Set(allRoots.global.map((r) => r.absDir));
  const roots = [
    ...(includeGlobal ? allRoots.global : []),
    ...(includeProject ? allRoots.project : []),
  ];

  const builtinSkills = new Set(meta.skills.filter((s) => s !== UI_SKILL_DIR));
  const allSkills = new Set(meta.skills);

  // Маркерные блоки (шаблоны необязательны: в v2-бандле их может не быть)
  const markerFiles = [];
  if (includeProject && targetExists) {
    for (const rel of ['AGENTS.md', 'CLAUDE.md', 'openspec/AGENTS.md']) {
      const abs = join(targetDir, rel);
      if (!isFile(abs)) continue;
      const text = readFileSync(abs, 'utf8');
      if (!text.includes(OPENSPEC_MARKERS.start) || !text.includes(OPENSPEC_MARKERS.end)) continue;
      const tpl = [resolve(bundleDir, rel), resolve(bundleDir, 'markers', rel)].find(isFile);
      if (tpl) markerFiles.push({ rel, abs, tpl });
    }
  }

  // Требование .git: только если затрагиваются файлы проекта
  let hasProjectOpenspec = Boolean(config) || markerFiles.length > 0;
  if (!hasProjectOpenspec && includeProject && targetExists) {
    const projectOnly = allRoots.project.filter((r) => !globalPaths.has(r.absDir));
    hasProjectOpenspec = listInstalledSkills(projectOnly, allSkills, []).length > 0;
  }
  const needGit = scope === 'project' || scope === 'all' || (scope === 'auto' && includeProject && hasProjectOpenspec);
  if (needGit && !existsSync(join(targetDir, '.git'))) {
    return fail(
      'В каталоге не инициализирован Git (.git не найден). Инициализация и применение OpenSpec заблокированы — запускайте команду только в корне Git-репозитория («git init»). Для патча только глобальных скиллов используйте --scope global.',
    );
  }

  const visited = new Set();
  const stateFiles = {};
  const skills = { updated: [], unchanged: [] };
  const rootStats = new Map(roots.map((r) => [r.absDir, { ...r, updated: 0, unchanged: 0, detected: false }]));
  const detectedByScope = { global: false, project: false };

  const syncFile = ({ realDir, relFile, skill, srcAbs, strip, into, stat }) => {
    const destAbs = join(realDir, relFile);
    const exists = existsSync(destAbs);
    const realKey = exists ? realpathSync(destAbs) : destAbs;
    if (visited.has(realKey)) return;
    visited.add(realKey);
    let content = normalizeLf(readFileSync(srcAbs, 'utf8'));
    if (strip && relFile === SKILL_FILE) content = stripAllowedToolsFrontmatter(content);
    const hash = sha256(content);
    stateFiles[realKey] = hash;
    const entry = { path: realKey, skill, file: relFile, sha256: hash };
    if (exists && normalizeLf(readFileSync(realKey, 'utf8')) === content) {
      into.unchanged.push(entry);
      if (stat) stat.unchanged++;
      return;
    }
    if (!dryRun) {
      mkdirSync(dirname(realKey), { recursive: true });
      writeFileSync(realKey, content, 'utf8');
    }
    into.updated.push(entry);
    if (stat) stat.updated++;
  };

  const installed = listInstalledSkills(roots, allSkills, warnings);
  const uiExisting = [];
  for (const item of installed) {
    const stat = rootStats.get(item.root.absDir);
    if (item.dirName === UI_SKILL_DIR) {
      uiExisting.push(item);
      continue;
    }
    stat.detected = true;
    detectedByScope[item.root.scopeKind] = true;
    const eveOnly = isEveSkillDir(item);
    for (const relFile of expectedSkillFiles(meta, item.dirName)) {
      const srcAbs = resolve(bundleDir, 'skills', item.dirName, relFile);
      if (!isFile(srcAbs)) continue;
      syncFile({ realDir: item.realSkillDir, relFile, skill: item.dirName, srcAbs, strip: eveOnly, into: skills, stat });
    }
  }
  const skillsDetected = installed.length - uiExisting.length;

  const linkUiIntoToolRoots = ({ shared, withSkills }) => {
    const sharedUiDir = join(realpathSync(shared.absDir), UI_SKILL_DIR);
    for (const r of withSkills) {
      if (r.absDir === shared.absDir || isSymlink(r.absDir)) continue;
      const rootReal = realpathSync(r.absDir);
      if (rootReal === dirname(sharedUiDir)) continue;
      const linkPath = join(r.absDir, UI_SKILL_DIR);
      let st = null;
      try {
        st = lstatSync(linkPath);
      } catch {
        st = null;
      }
      const entry = { path: linkPath, skill: UI_SKILL_DIR, file: SKILL_FILE, sha256: sha256(normalizeLf(readFileSync(uiSrc, 'utf8'))) };
      if (st?.isSymbolicLink()) {
        // Симлинк на общий каталог — актуален; прочие симлинки/каталоги обработаны выше как установленные скиллы
        let target = null;
        try {
          target = realpathSync(linkPath);
        } catch {
          target = null;
        }
        if (target === sharedUiDir || (existsSync(sharedUiDir) && target === realpathSync(sharedUiDir))) bonus.unchanged.push(entry);
        continue;
      }
      if (st) continue;
      if (isEveRoot(r)) {
        // Eve получает копию без allowed-tools, симлинк на общий SKILL.md ему не подходит
        syncFile({ realDir: join(rootReal, UI_SKILL_DIR), relFile: SKILL_FILE, skill: UI_SKILL_DIR, srcAbs: uiSrc, strip: true, into: bonus });
        continue;
      }
      if (!dryRun) {
        try {
          symlinkSync(relative(rootReal, sharedUiDir), linkPath, process.platform === 'win32' ? 'junction' : 'dir');
        } catch {
          // Нет прав на симлинки (Windows): кладём копию SKILL.md
          syncFile({ realDir: join(rootReal, UI_SKILL_DIR), relFile: SKILL_FILE, skill: UI_SKILL_DIR, srcAbs: uiSrc, strip: false, into: bonus });
          continue;
        }
      }
      bonus.updated.push(entry);
    }
  };

  // Бонусный скилл openspec-ui: рядом с найденными скиллами OpenSpec, без симлинков
  const bonus = { updated: [], unchanged: [] };
  const uiSrc = resolve(bundleDir, 'skills', UI_SKILL_DIR, SKILL_FILE);
  if (isFile(uiSrc)) {
    for (const kind of ['global', 'project']) {
      if (!detectedByScope[kind]) continue;
      const withSkills = [...rootStats.values()].filter((r) => r.scopeKind === kind && r.detected);
      const sharedAbs =
        kind === 'global'
          ? resolve(expandHome(meta.globalSharedSkillsDir || '~/.agents/skills', homeDir))
          : resolve(targetDir, meta.sharedSkillsDir || '.agents/skills');
      const shared = withSkills.find((r) => r.absDir === sharedAbs);
      const targets = shared ? [shared] : withSkills.filter((r) => !isSymlink(r.absDir));
      const dirs = new Map();
      for (const r of targets) {
        const uiAbs = join(r.absDir, UI_SKILL_DIR);
        const rootReal = realpathSync(r.absDir);
        let realUi = null;
        try {
          if (existsSync(uiAbs)) realUi = realpathSync(uiAbs);
        } catch {
          realUi = null;
        }
        const realDir = realUi ?? join(rootReal, UI_SKILL_DIR);
        dirs.set(realDir, isEveSkillDir({ root: r, rootReal, realSkillDir: realDir }));
      }
      for (const item of uiExisting) {
        if (item.root.scopeKind === kind) dirs.set(item.realSkillDir, isEveSkillDir(item));
      }
      for (const [realDir, strip] of [...dirs].sort(([a], [b]) => (a < b ? -1 : 1))) {
        syncFile({ realDir, relFile: SKILL_FILE, skill: UI_SKILL_DIR, srcAbs: uiSrc, strip, into: bonus });
      }

      // Общий корень не виден агентам с собственным каталогом (.claude/skills и т.п.): добавляем туда openspec-ui
      if (shared) linkUiIntoToolRoots({ shared, withSkills });
    }
  }

  // Маркерные блоки
  const markers = { updated: [], unchanged: [] };
  for (const { rel, abs, tpl } of markerFiles) {
    const current = readFileSync(abs, 'utf8');
    const patched = replaceBetweenMarkers(current, readFileSync(tpl, 'utf8'));
    if (patched === null) continue;
    if (normalizeLf(current) === normalizeLf(patched)) {
      markers.unchanged.push(rel);
    } else {
      if (!dryRun) writeFileSync(abs, normalizeLf(patched), 'utf8');
      markers.updated.push(rel);
    }
  }

  // Схемы проекта и языковой контекст config.yaml (не зависят от наличия проектных скиллов)
  const schemas = { updated: [], unchanged: [], skippedBecausePreset: false };
  let configUpdated = false;
  let configUnchanged = false;
  if (includeProject && config) {
    const bundleSchemasDir = resolve(bundleDir, 'schemas');
    const localSpecDriven = join(targetDir, 'openspec', 'schemas', 'spec-driven');
    if (config.preset !== undefined && config.preset !== null && !existsSync(localSpecDriven)) {
      schemas.skippedBecausePreset = true;
    } else if (isDir(bundleSchemasDir)) {
      for (const rel of listFilesRecursive(bundleSchemasDir)) {
        const destRel = posix.join('openspec/schemas', rel);
        const destAbs = join(targetDir, destRel);
        const content = normalizeLf(readFileSync(join(bundleSchemasDir, rel), 'utf8'));
        if (isFile(destAbs) && normalizeLf(readFileSync(destAbs, 'utf8')) === content) {
          schemas.unchanged.push(destRel);
        } else {
          if (!dryRun) {
            mkdirSync(dirname(destAbs), { recursive: true });
            writeFileSync(destAbs, content, 'utf8');
          }
          schemas.updated.push(destRel);
        }
      }
    }

    const hasRussian = config.parseError
      ? RU_CONTEXT_RE.test(config.text)
      : config.context !== undefined && RU_CONTEXT_RE.test(config.context);
    if (hasRussian) {
      configUnchanged = true;
    } else if (/^context\s*:/m.test(config.text)) {
      warnings.push(
        `Предупреждение: в ${config.rel} уже задан context без указания русского языка; добавьте «Language: Russian» вручную.`,
      );
    } else {
      if (!dryRun) writeFileSync(config.abs, insertRussianContext(config.text), 'utf8');
      configUpdated = true;
    }
  }

  // Legacy v1: только предупреждения
  const scanProject = includeProject && targetExists;
  const legacy =
    scanProject || includeGlobal
      ? detectLegacyV1Artifacts(scanProject ? targetDir : null, meta, includeGlobal ? { homeDir } : {})
      : [];
  for (const l of legacy) {
    if (l.retired) {
      warnings.push(
        `Предупреждение: каталог ${l.dirs.join(', ')} относится к выведенному из поддержки инструменту «${l.name}»${l.successorName ? ` (преемник: ${l.successorName})` : ''}. Файлы не изменены; перейдите на ${l.successorName ?? 'поддерживаемый инструмент'}.`,
      );
    } else {
      warnings.push(
        `Предупреждение: найдены legacy-артефакты OpenSpec v1 (команды /opsx) в ${l.dirs.join(', ')} (файлов: ${l.files.length}). Выполните «openspec update» для миграции на v2; файлы не изменены.`,
      );
    }
  }

  const markersCount = markers.updated.length + markers.unchanged.length;
  if (skillsDetected === 0 && !config && markersCount === 0) {
    return {
      ...fail('Не обнаружено установленных артефактов OpenSpec в выбранной области. Сначала выполните «openspec init».'),
      legacy,
      unsupportedTools: legacy,
    };
  }

  const totalUpdated = skills.updated.length + markers.updated.length;
  const totalUnchanged = skills.unchanged.length + markers.unchanged.length;
  const allUpToDate =
    totalUpdated === 0 &&
    schemas.updated.length === 0 &&
    bonus.updated.length === 0 &&
    !configUpdated;

  if (!dryRun && (skills.updated.length + skills.unchanged.length + bonus.updated.length + bonus.unchanged.length) > 0) {
    const prev = readRuState(homeDir);
    writeRuState(homeDir, {
      ...prev,
      bundleVersion: bundleTag,
      openspecVersion: expectedVersion,
      files: { ...prev.files, ...stateFiles },
    });
  }

  const effectiveScope = includeGlobal && includeProject ? 'all' : includeGlobal ? 'global' : 'project';
  const act = dryRun ? 'будет обновлено' : 'обновлено';
  const reportLines = [header, `Область применения: ${effectiveScope}${scope === effectiveScope ? '' : ` (запрошено: ${scope})`}`, ...warnings];
  const activeRoots = [...rootStats.values()].filter((r) => r.detected);
  if (activeRoots.length > 0) {
    reportLines.push('Обработанные корни скиллов:');
    for (const r of activeRoots) {
      reportLines.push(
        `  - [${r.scopeKind}] ${r.label} (инструментов: ${r.toolIds.length}): ${act} ${r.updated}, уже актуально ${r.unchanged}`,
      );
    }
  }
  if (schemas.skippedBecausePreset) {
    reportLines.push('  - Схемы OpenSpec: пропущены (в config.yaml задан preset без локальной схемы spec-driven)');
  } else if (schemas.updated.length > 0 || schemas.unchanged.length > 0) {
    const cfgStatus = configUpdated ? `, config.yaml: ${act}` : configUnchanged ? ', config.yaml: уже настроен' : '';
    reportLines.push(
      `  - Схемы OpenSpec (openspec/schemas): ${act} ${schemas.updated.length}, уже актуально ${schemas.unchanged.length}${cfgStatus}`,
    );
  } else if (configUpdated) {
    reportLines.push(`  - config.yaml: ${act} (языковой контекст)`);
  }
  if (markersCount > 0) {
    reportLines.push(`  - Маркерные блоки (AGENTS.md/CLAUDE.md): ${act} ${markers.updated.length}, уже актуально ${markers.unchanged.length}`);
  }
  if (bonus.updated.length > 0 || bonus.unchanged.length > 0) {
    reportLines.push(`  - Скилл веб-панели (openspec-ui): ${act} ${bonus.updated.length}, уже актуально ${bonus.unchanged.length}`);
  }
  if (allUpToDate) {
    const msg = `Все артефакты OpenSpec уже актуальны (проверено файлов: ${totalUnchanged}).`;
    messages.push(msg);
    reportLines.push(msg);
  } else {
    const msg = dryRun
      ? `Итого (dry-run): было бы обновлено файлов: ${totalUpdated}, уже актуально: ${totalUnchanged}. Файлы на диске не изменены.`
      : `Итого: обновлено файлов: ${totalUpdated}, уже актуально: ${totalUnchanged}.`;
    messages.push(msg);
    reportLines.push(msg);
  }

  return {
    ok: true,
    exitCode: 0,
    ...emptyResult(),
    effectiveScope,
    roots: activeRoots.map(({ scopeKind, label, absDir, toolIds, updated, unchanged }) => ({ scopeKind, label, absDir, toolIds, updated, unchanged })),
    skills,
    markers,
    schemas,
    configUpdated,
    bonus,
    legacy,
    unsupportedTools: legacy,
    totalUpdated,
    totalUnchanged,
    allUpToDate,
    warnings,
    messages,
    report: reportLines.join('\n'),
  };
}
