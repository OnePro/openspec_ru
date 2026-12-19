import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';

function sandboxError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertRegularPath(path, root) {
  const resolved = resolve(path);
  if (resolved !== root && !resolved.startsWith(`${root}${sep}`)) throw sandboxError('Путь выходит за пределы каталога openspec.');
  const stat = lstatSync(resolved);
  if (stat.isSymbolicLink()) throw sandboxError('Символические ссылки в openspec не поддерживаются для предпросмотра.');
  return stat;
}

function walkRegularFiles(root, relative = '') {
  const current = resolve(root, relative);
  const stat = assertRegularPath(current, root);
  if (stat.isFile()) return [relative];
  if (!stat.isDirectory()) return [];
  return readdirSync(current).sort().flatMap((entry) => walkRegularFiles(root, join(relative, entry)));
}

export function computeSourceRevision(projectDir) {
  const root = resolve(projectDir, 'openspec');
  const hash = createHash('sha256');
  for (const relative of walkRegularFiles(root)) {
    hash.update(relative.replace(/\\/g, '/'));
    hash.update('\0');
    hash.update(readFileSync(resolve(root, relative)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function copyRegularTree(source, destination, root) {
  const stat = assertRegularPath(source, root);
  if (stat.isDirectory()) {
    mkdirSync(destination, { recursive: true, mode: 0o700 });
    for (const entry of readdirSync(source).sort()) copyRegularTree(resolve(source, entry), resolve(destination, entry), root);
  } else if (stat.isFile()) {
    copyFileSync(source, destination);
    chmodSync(destination, statSync(source).mode & 0o777);
  }
}

export function createOpenspecSandbox(projectDir, options = {}) {
  const source = resolve(projectDir, 'openspec');
  assertRegularPath(source, source);
  const before = computeSourceRevision(projectDir);
  const directory = mkdtempSync(join(tmpdir(), 'openspec-ru-preview-'));
  options.onCreated?.(directory);
  try {
    chmodSync(directory, 0o700);
    const openspecDir = resolve(directory, 'openspec');
    copyRegularTree(source, openspecDir, source);
    options.afterCopy?.();
    const sourceRevision = computeSourceRevision(projectDir);
    if (before !== sourceRevision) throw sandboxError('Исходные файлы изменились во время подготовки предпросмотра. Повторите операцию.', 409);
    return {
      directory,
      openspecDir,
      sourceRevision,
      cleanup: () => rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }),
    };
  } catch (error) {
    rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    throw error;
  }
}

export async function withOpenspecSandbox(projectDir, callback, options = {}) {
  const sandbox = createOpenspecSandbox(projectDir, options);
  try {
    return await callback(sandbox);
  } finally {
    sandbox.cleanup();
  }
}
