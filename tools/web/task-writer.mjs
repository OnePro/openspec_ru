import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { scanOpenspecProject } from './scanner.mjs';

function operationError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function setTaskCompletion(projectDir, payload) {
  if (!payload || typeof payload.change !== 'string' || !Number.isInteger(payload.ref) || typeof payload.done !== 'boolean' || typeof payload.revision !== 'string') {
    throw operationError('Укажите change, ref, done и revision.', 400);
  }
  const root = resolve(projectDir);
  const snapshot = scanOpenspecProject(root);
  const change = snapshot.changes.find((item) => item.folder === payload.change && !item.archived);
  if (!change) throw operationError('Активное изменение не найдено.', 404);
  if (change.files.tasks === null || change.files.tasks === undefined) throw operationError('Файл tasks.md не найден.', 404);

  const changesRoot = resolve(root, 'openspec', 'changes');
  const changeDir = resolve(root, change.dirPath);
  if (dirname(changeDir) !== changesRoot || !changeDir.startsWith(`${changesRoot}${sep}`)) {
    throw operationError('Путь изменения выходит за пределы проекта.', 400);
  }
  const tasksPath = resolve(changeDir, 'tasks.md');
  const raw = readFileSync(tasksPath);
  const actualRevision = createHash('sha256').update(raw).digest('hex');
  if (actualRevision !== payload.revision) {
    throw operationError('Файл tasks.md изменился. Обновите задачи и повторите действие.', 409);
  }

  const text = raw.toString('utf8');
  const lines = text.match(/[^\r\n]*(?:\r\n|\n|$)/g)?.filter(Boolean) || [];
  if (payload.ref < 0 || payload.ref >= lines.length) throw operationError('Строка задачи не найдена.', 400);
  const line = lines[payload.ref];
  const match = line.match(/^(\s*[-*]\s+\[)( |x|X)(\]\s+)/);
  if (!match) throw operationError('Указанная строка больше не является задачей.', 400);
  const currentDone = match[2] !== ' ';
  if (currentDone !== payload.done) {
    const markerOffset = Buffer.byteLength(lines.slice(0, payload.ref).join(''), 'utf8') + Buffer.byteLength(match[1], 'utf8');
    const updated = Buffer.concat([
      raw.subarray(0, markerOffset),
      Buffer.from(payload.done ? 'x' : ' '),
      raw.subarray(markerOffset + 1),
    ]);
    const tempPath = resolve(changeDir, `.tasks-${randomUUID()}.tmp`);
    try {
      writeFileSync(tempPath, updated, { mode: statSync(tasksPath).mode });
      renameSync(tempPath, tasksPath);
    } finally {
      try { unlinkSync(tempPath); } catch {}
    }
  }
  return { ok: true, change: change.id, ref: payload.ref, done: payload.done };
}
