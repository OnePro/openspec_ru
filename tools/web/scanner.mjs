// Сканер каталога openspec/ для веб-панели OpenSpec RU (design D1).
// Работает строго в режиме только чтения: никогда не изменяет файлы в openspec/.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, posix, resolve } from 'node:path';
import { DEFAULT_BUNDLE_DIR, readBundleMeta } from '../apply/index.mjs';
import { parseYaml } from '../lib/yaml.mjs';

const ARCHIVE_FOLDER_RE = /^(\d{4}-\d{2}-\d{2})-(.+)$/;

const DEFAULT_ARTIFACTS = [
  { id: 'proposal', generates: 'proposal.md', description: 'Предложение', requires: [] },
  { id: 'specs', generates: 'specs/**/*.md', description: 'Спецификации', requires: ['proposal'] },
  { id: 'design', generates: 'design.md', description: 'Дизайн', requires: ['proposal'] },
  { id: 'tasks', generates: 'tasks.md', description: 'Задачи', requires: ['specs', 'design'] },
];

function normalizeSchema(schema, fallback = false) {
  const artifacts = Array.isArray(schema?.artifacts) ? schema.artifacts : null;
  if (!artifacts?.length) throw new Error('В схеме отсутствует список artifacts.');
  const ids = new Set();
  const normalized = artifacts.map((artifact) => {
    if (!artifact || typeof artifact.id !== 'string' || !artifact.id.trim()) {
      throw new Error('Артефакт схемы должен содержать непустой id.');
    }
    if (ids.has(artifact.id)) throw new Error(`Повторяющийся артефакт: ${artifact.id}.`);
    ids.add(artifact.id);
    return {
      id: artifact.id,
      generates: String(artifact.generates ?? ''),
      description: String(artifact.description ?? artifact.id),
      requires: Array.isArray(artifact.requires) ? artifact.requires.map(String) : [],
    };
  });
  for (const artifact of normalized) {
    for (const dep of artifact.requires) {
      if (!ids.has(dep)) throw new Error(`Артефакт ${artifact.id} зависит от неизвестного ${dep}.`);
    }
  }
  return {
    id: String(schema.name ?? ''),
    description: String(schema.description ?? schema.name ?? ''),
    artifacts: normalized,
    fallback,
  };
}

export function loadWorkflowSchemas(openspecDir) {
  const schemas = new Map();
  const schemasDir = resolve(openspecDir, 'schemas');
  if (isDir(schemasDir)) {
    for (const entry of readdirSync(schemasDir).sort()) {
      if (entry.startsWith('.')) continue;
      const schemaPath = resolve(schemasDir, entry, 'schema.yaml');
      if (!isFile(schemaPath)) continue;
      try {
        const schema = normalizeSchema(parseYaml(readFileSync(schemaPath, 'utf8')));
        schema.id = entry;
        schemas.set(entry, { ...schema, valid: true, error: null });
      } catch (err) {
        schemas.set(entry, {
          id: entry,
          description: entry,
          artifacts: [],
          valid: false,
          error: err.message,
          fallback: false,
        });
      }
    }
  }
  if (!schemas.has('spec-driven')) {
    schemas.set('spec-driven', {
      ...normalizeSchema({ name: 'spec-driven', description: 'Предложение → спецификации → дизайн → задачи', artifacts: DEFAULT_ARTIFACTS }, true),
      valid: true,
      error: null,
    });
  }
  return schemas;
}

function isDir(absPath) {
  try {
    return statSync(absPath).isDirectory();
  } catch {
    return false;
  }
}

function isFile(absPath) {
  try {
    return statSync(absPath).isFile();
  } catch {
    return false;
  }
}

function readUtf8OrNull(absPath) {
  if (!isFile(absPath)) return null;
  return readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
}

/**
 * Рекурсивно находит все файлы `spec.md` внутри `specsRootDir`
 * и возвращает отсортированный массив `{ cap, path, src }`,
 * где `cap` всегда нормализован через POSIX `/`.
 */
export function scanSpecFiles(specsRootDir, pathPrefix = 'openspec/specs') {
  if (!isDir(specsRootDir)) return [];
  const results = [];

  function walk(relParts) {
    const currentAbs = resolve(specsRootDir, ...relParts);
    let entries;
    try {
      entries = readdirSync(currentAbs).sort();
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.startsWith('.')) continue;
      const entryAbs = resolve(currentAbs, entry);
      if (isDir(entryAbs)) {
        walk([...relParts, entry]);
      } else if (entry === 'spec.md' && relParts.length > 0 && isFile(entryAbs)) {
        const cap = relParts.join('/').replace(/\\/g, '/');
        const relFilePath = posix.join(pathPrefix.replace(/\\/g, '/'), cap, 'spec.md');
        const src = readFileSync(entryAbs, 'utf8').replace(/\r\n/g, '\n');
        results.push({ cap, path: relFilePath, src });
      }
    }
  }

  walk([]);
  return results.sort((a, b) => a.cap.localeCompare(b.cap));
}

/**
 * Подсчитывает выполненные и общие задачи из содержимого `tasks.md`.
 */
export function summarizeTasksMarkdown(tasksSrc) {
  if (!tasksSrc) {
    return { done: 0, total: 0, pct: 0 };
  }
  let total = 0;
  let done = 0;
  for (const line of tasksSrc.split('\n')) {
    const m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+/);
    if (m) {
      total++;
      if (m[1] !== ' ') done++;
    }
  }
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

export function parseTasksMarkdown(tasksSrc) {
  const groups = [];
  let group = null;
  if (!tasksSrc) return groups;
  tasksSrc.split('\n').forEach((line, lineIndex) => {
    let match = line.match(/^##\s+(.*)/);
    if (match) {
      group = { title: match[1].trim(), items: [] };
      groups.push(group);
      return;
    }
    match = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)/);
    if (!match) return;
    if (!group) {
      group = { title: 'Задачи', items: [] };
      groups.push(group);
    }
    const numbered = match[2].match(/^(\d+(?:\.\d+)*)\s+(.*)/);
    group.items.push({
      ref: lineIndex,
      done: match[1] !== ' ',
      num: numbered ? numbered[1] : '',
      text: numbered ? numbered[2] : match[2],
    });
  });
  return groups;
}

function buildNextAction({ id, archived, status, artifacts }) {
  if (archived) return null;
  if (status === 'done') {
    return {
      key: 'archive',
      label: 'Проверить и заархивировать',
      command: `openspec validate ${id} --type change && openspec archive ${id}`,
    };
  }
  if (status === 'todo' || status === 'progress') {
    return {
      key: 'apply',
      label: status === 'todo' ? 'Начать реализацию' : 'Продолжить реализацию',
      command: `/openspec-apply-change ${id}`,
    };
  }
  const next = artifacts.find((artifact) => artifact.state === 'ready');
  return {
    key: 'plan',
    label: next ? `Создать артефакт: ${next.label}` : 'Продолжить планирование',
    command: `/openspec-update-change ${id}`,
  };
}

function latestModification(changeDirAbs, artifacts, specFiles) {
  let latest = 0;
  const paths = [resolve(changeDirAbs, '.openspec.yaml')];
  for (const artifact of artifacts) {
    if (artifact.generates && !/[*?]/.test(artifact.generates)) paths.push(resolve(changeDirAbs, artifact.generates));
  }
  for (const spec of specFiles) paths.push(resolve(changeDirAbs, 'specs', spec.cap, 'spec.md'));
  for (const path of paths) {
    try {
      latest = Math.max(latest, statSync(path).mtimeMs);
    } catch {}
  }
  return latest ? new Date(latest).toISOString() : null;
}

/**
 * Читает метаданные `.openspec.yaml` внутри папки изменения.
 */
function readChangeMeta(changeDirAbs) {
  const metaAbs = resolve(changeDirAbs, '.openspec.yaml');
  if (!isFile(metaAbs)) {
    return { hasMetaFile: false, schema: 'spec-driven', created: null };
  }
  const raw = readFileSync(metaAbs, 'utf8');
  try {
    const parsed = parseYaml(raw);
    const schema =
      parsed && typeof parsed === 'object' && typeof parsed.schema === 'string' && parsed.schema.trim()
        ? parsed.schema.trim()
        : 'spec-driven';
    const created =
      parsed && typeof parsed === 'object' && parsed.created !== undefined && parsed.created !== null
        ? String(parsed.created).trim()
        : null;
    return { hasMetaFile: true, schema, created };
  } catch {
    const schemaMatch = raw.match(/^schema:\s*([^\r\n#]+)/m);
    const createdMatch = raw.match(/^created:\s*([^\r\n#]+)/m);
    return {
      hasMetaFile: true,
      schema: schemaMatch ? schemaMatch[1].trim() : 'spec-driven',
      created: createdMatch ? createdMatch[1].trim() : null,
    };
  }
}

function artifactExists(changeDirAbs, artifact, files, specFiles) {
  if (artifact.generates === 'specs/**/*.md') return specFiles.length > 0;
  if (!artifact.generates || /[*?]/.test(artifact.generates)) return false;
  if (Object.hasOwn(files, artifact.id)) return files[artifact.id] !== null;
  return isFile(resolve(changeDirAbs, artifact.generates));
}

function buildArtifacts(changeDirAbs, schema, files, specFiles) {
  if (!schema?.valid) {
    return Object.entries(files)
      .filter(([, src]) => src !== null)
      .map(([id]) => ({
        id,
        key: id,
        label: id,
        file: `${id}.md`,
        deps: [],
        has: true,
        state: 'complete',
      }));
  }
  const presence = new Map();
  for (const artifact of schema.artifacts) {
    presence.set(artifact.id, artifactExists(changeDirAbs, artifact, files, specFiles));
  }
  return schema.artifacts.map((artifact) => {
    const has = presence.get(artifact.id);
    const waits = artifact.requires.filter((dep) => !presence.get(dep));
    return {
      id: artifact.id,
      key: artifact.id,
      label: artifact.description,
      file: artifact.generates,
      deps: [...artifact.requires],
      has,
      waits,
      state: has ? 'complete' : waits.length ? 'blocked' : 'ready',
    };
  });
}

/**
 * Читает одну папку изменения (активную или архивную).
 * Возвращает `null`, если папка не содержит ни `.openspec.yaml`, ни артефактов OpenSpec.
 */
function readChangeDirectory(changeDirAbs, folderName, { isArchive = false, usedIds = new Set(), schemas } = {}) {
  const meta = readChangeMeta(changeDirAbs);
  const proposal = readUtf8OrNull(resolve(changeDirAbs, 'proposal.md'));
  const design = readUtf8OrNull(resolve(changeDirAbs, 'design.md'));
  const tasksAbs = resolve(changeDirAbs, 'tasks.md');
  const tasksRaw = isFile(tasksAbs) ? readFileSync(tasksAbs) : null;
  const tasks = tasksRaw ? tasksRaw.toString('utf8').replace(/\r\n/g, '\n') : null;
  const specsDirAbs = resolve(changeDirAbs, 'specs');
  const hasSpecsDir = isDir(specsDirAbs);

  const dirPath = isArchive
    ? posix.join('openspec/changes/archive', folderName.replace(/\\/g, '/'))
    : posix.join('openspec/changes', folderName.replace(/\\/g, '/'));

  const specFiles = scanSpecFiles(specsDirAbs, posix.join(dirPath, 'specs'));

  const isChangeFolder =
    meta.hasMetaFile ||
    proposal !== null ||
    design !== null ||
    tasks !== null ||
    hasSpecsDir ||
    specFiles.length > 0;

  if (!isChangeFolder) return null;

  let id = folderName;
  let archived = null;

  if (isArchive) {
    const m = folderName.match(ARCHIVE_FOLDER_RE);
    if (m) {
      archived = m[1];
      const canonical = m[2];
      id = usedIds.has(canonical) ? folderName : canonical;
    } else {
      archived = 'archive';
    }
  }

  usedIds.add(id);

  const { done, total, pct } = summarizeTasksMarkdown(tasks);
  const status = archived
    ? 'archive'
    : !tasks
      ? 'draft'
      : total === 0 || done === 0
        ? 'todo'
        : done < total
          ? 'progress'
          : 'done';
  const schema = schemas?.get(meta.schema);
  const files = { proposal, design, tasks };
  if (schema?.valid) {
    for (const artifact of schema.artifacts) {
      if (!Object.hasOwn(files, artifact.id) && artifact.generates && !/[*?]/.test(artifact.generates)) {
        files[artifact.id] = readUtf8OrNull(resolve(changeDirAbs, artifact.generates));
      }
    }
  }
  const artifacts = buildArtifacts(changeDirAbs, schema, files, specFiles);
  const nextAction = buildNextAction({ id, archived, status, artifacts });

  return {
    id,
    folder: folderName,
    dirPath,
    copyPath: dirPath,
    schema: meta.schema,
    schemaError: schema && !schema.valid ? schema.error : schema ? null : `Схема ${meta.schema} не найдена.`,
    artifacts,
    nextAction,
    readyToArchive: !archived && status === 'done' && total > 0,
    updatedAt: latestModification(changeDirAbs, schema?.artifacts ?? [], specFiles),
    taskGroups: parseTasksMarkdown(tasks),
    tasksRevision: tasksRaw ? createHash('sha256').update(tasksRaw).digest('hex') : null,
    created: meta.created,
    archived,
    status,
    done,
    total,
    pct,
    files: {
      ...files,
    },
    specs: specFiles.map((s) => s.cap),
    specFiles,
  };
}

export function summarizeProjectState(state) {
  return {
    ...state,
    changes: state.changes.map((change) => ({
      ...change,
      files: {},
      specFiles: change.specFiles.map(({ cap, path }) => ({ cap, path })),
    })),
    specs: state.specs.map((spec) => ({
      cap: spec.cap,
      path: spec.path,
      reqCount: (spec.src.match(/^###\s+Requirement:/gim) || []).length,
      scnCount: (spec.src.match(/^####\s+Scenario:/gim) || []).length,
    })),
  };
}

/**
 * Сканирует проект OpenSpec и возвращает полный снимок состояния для веб-панели.
 *
 * @param {string} projectDir Путь к корню проекта
 * @param {object} [options]
 * @param {string} [options.bundleDir] Путь к каталогу dist-ru
 * @param {boolean} [options.summary] Не включать исходное содержимое документов
 */
export function scanOpenspecProject(projectDir, options = {}) {
  const targetDir = resolve(projectDir ?? process.cwd());
  const openspecDir = resolve(targetDir, 'openspec');

  if (!isDir(openspecDir)) {
    const err = new Error(
      'В текущем каталоге не найден проект OpenSpec (папка openspec/ отсутствует). Сначала инициализируйте проект: npx github:OnePro/openspec_ru init',
    );
    err.code = 'NO_OPENSPEC_DIR';
    err.exitCode = 1;
    throw err;
  }

  let bundleVersion = 'v1.15.0';
  try {
    const meta = readBundleMeta(options.bundleDir ?? DEFAULT_BUNDLE_DIR);
    bundleVersion = meta?.upstream?.tag ?? (meta?.openspecVersion ? `v${meta.openspecVersion}` : 'v1.15.0');
  } catch {
    // Используем дефолтную версию, если метаданные бандла недоступны
  }

  const repoName = basename(targetDir) || 'openspec';
  const specs = scanSpecFiles(resolve(openspecDir, 'specs'), 'openspec/specs');
  const schemas = loadWorkflowSchemas(openspecDir);

  const changesDir = resolve(openspecDir, 'changes');
  const changes = [];
  const usedIds = new Set();

  if (isDir(changesDir)) {
    const entries = readdirSync(changesDir).sort();
    for (const entry of entries) {
      if (entry === 'archive' || entry.startsWith('.')) continue;
      const entryAbs = resolve(changesDir, entry);
      if (!isDir(entryAbs)) continue;
      const item = readChangeDirectory(entryAbs, entry, { isArchive: false, usedIds, schemas });
      if (item) changes.push(item);
    }

    const archiveDir = resolve(changesDir, 'archive');
    if (isDir(archiveDir)) {
      const archiveEntries = readdirSync(archiveDir).sort().reverse();
      for (const entry of archiveEntries) {
        if (entry.startsWith('.')) continue;
        const entryAbs = resolve(archiveDir, entry);
        if (!isDir(entryAbs)) continue;
        const item = readChangeDirectory(entryAbs, entry, { isArchive: true, usedIds, schemas });
        if (item) changes.push(item);
      }
    }
  }

  const state = {
    repoName,
    bundleVersion,
    generatedAt: new Date().toISOString(),
    schemas: [...schemas.values()].map(({ id, description, valid, error, artifacts }) => ({
      id,
      description,
      valid,
      error,
      artifacts: artifacts.map(({ id: artifactId, generates, description: label, requires }) => ({
        id: artifactId,
        generates,
        label,
        requires,
      })),
    })),
    changes,
    specs,
  };
  return options.summary ? summarizeProjectState(state) : state;
}
