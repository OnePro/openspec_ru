// HTTP + SSE сервер веб-панели OpenSpec RU (design D1, D2).
// Изменяет openspec/ только через явные защищённые операции пользователя.

import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, unlinkSync, watch, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanOpenspecProject } from './scanner.mjs';
import { setTaskCompletion } from './task-writer.mjs';
import { CliOperationRunner } from './cli-operations.mjs';
import { OperationJournal } from './operation-journal.mjs';
import { searchProjectSnapshot } from './search.mjs';
import { buildCoverage } from './coverage.mjs';
import { comparePreviewDirectories } from './preview-diff.mjs';

const HOST = '127.0.0.1';
const UI_HTML_PATH = resolve(dirname(fileURLToPath(import.meta.url)), 'ui.html');
const UI_CORE_PATH = resolve(dirname(fileURLToPath(import.meta.url)), 'ui-core.cjs');
const HELP_CONTENT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), 'help-content.cjs');
const VENDOR_DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'vendor');
const ASSETS = new Map([
  ['/assets/alpine-3.14.1.min.js', 'alpine-3.14.1.min.js'],
  ['/assets/tailwind-3.4.17.js', 'tailwind-3.4.17.js'],
]);
const DEFAULT_PORT = 3000;
const LAST_PORT = 3015;
const DEBOUNCE_MS = 200;
const CLI_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../apply/cli.mjs');
const DETACH_TIMEOUT_MS = 4000;
const DETACH_POLL_MS = 80;
const MAX_BODY_BYTES = 16 * 1024;

function isDirectory(absPath) {
  try {
    return statSync(absPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Путь к файлу состояния запущенного сервера для данного проекта.
 */
export function getStateFilePath(projectDir) {
  const root = resolve(projectDir);
  if (isDirectory(resolve(root, '.git'))) {
    return resolve(root, '.git/openspec-ru-web.json');
  }
  const hash = createHash('sha1').update(root).digest('hex').slice(0, 12);
  return resolve(os.tmpdir(), `openspec-ru-web-${hash}.json`);
}

function removeFile(absPath) {
  try {
    unlinkSync(absPath);
  } catch {
    // Файла уже нет
  }
}

function sendText(res, status, contentType, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': contentType, ...headers });
  res.end(body);
}

function sendJson(res, status, data, onFinish) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body, onFinish);
}

function isAllowedHost(host, port) {
  const normalized = String(host || '').toLowerCase();
  return normalized === `127.0.0.1:${port}` || normalized === `localhost:${port}`;
}

function isTokenValid(value, expected) {
  if (typeof value !== 'string') return false;
  const actualBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

async function readJsonBody(req) {
  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_BODY_BYTES) {
    const err = new Error('Тело запроса слишком большое.');
    err.statusCode = 413;
    throw err;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const err = new Error('Тело запроса слишком большое.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Ожидался JSON-объект.');
    return parsed;
  } catch {
    const err = new Error('Некорректный JSON в теле запроса.');
    err.statusCode = 400;
    throw err;
  }
}

function listenOn(server, port) {
  return new Promise((resolvePromise, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolvePromise(server.address().port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  });
}

async function listenWithPort(server, requestedPort) {
  if (requestedPort !== undefined) {
    return listenOn(server, requestedPort);
  }
  for (let port = DEFAULT_PORT; port <= LAST_PORT; port++) {
    try {
      return await listenOn(server, port);
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err;
    }
  }
  throw new Error(`Не удалось занять свободный порт в диапазоне ${DEFAULT_PORT}–${LAST_PORT}.`);
}

function openInBrowser(url) {
  let command;
  let args;
  if (process.platform === 'win32') {
    command = 'cmd';
    args = ['/c', 'start', '""', url];
  } else if (process.platform === 'darwin') {
    command = 'open';
    args = [url];
  } else {
    command = 'xdg-open';
    args = [url];
  }
  try {
    const child = spawn(command, args, {
      detached: true,
      stdio: 'ignore',
      windowsVerbatimArguments: process.platform === 'win32',
    });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Открытие браузера необязательно
  }
}

/**
 * Запускает веб-панель для проекта. Бросает ошибку с `code` и `exitCode`,
 * если в проекте нет каталога openspec/.
 *
 * @param {string} projectDir
 * @param {object} [options]
 * @param {number} [options.port] Явный порт (0 — любой свободный)
 * @param {boolean} [options.openBrowser=true] Открыть браузер
 */
export async function startWebServer(projectDir, options = {}) {
  const root = resolve(projectDir);
  const journal = new OperationJournal();
  const cliRunner = options.cliRunner || new CliOperationRunner(root);
  cliRunner.journal = journal;
  // Бросает NO_OPENSPEC_DIR (exitCode 1), если openspec/ отсутствует
  scanOpenspecProject(root);

  const openspecDir = resolve(root, 'openspec');
  const clients = new Set();
  const sessionId = randomUUID();
  const authToken = randomBytes(32).toString('hex');
  let snapshotSequence = 0;
  let dataVersion = 1;
  const searchCache = new Map();
  // Индекс не содержит Markdown; детали отдают /api/change и /api/spec.
  const readSnapshot = () => {
    const snapshot = scanOpenspecProject(root, { summary: true });
    const archiveTotal = snapshot.changes.filter((change) => change.archived).length;
    snapshot.changes = snapshot.changes.filter((change) => !change.archived);
    return {
      ...snapshot,
      archiveTotal,
      sessionId,
      dataVersion,
      sequence: ++snapshotSequence,
    };
  };
  let watcher = null;
  let debounceTimer = null;
  let closePromise = null;
  const pendingPaths = new Set();

  const broadcastUpdate = () => {
    const paths = [...pendingPaths].sort();
    pendingPaths.clear();
    const payload = `event: update\ndata: ${JSON.stringify({ ts: Date.now(), dataVersion, paths })}\n\n`;
    for (const client of clients) client.write(payload);
  };

  const scheduleUpdate = (filename) => {
    if (filename) pendingPaths.add(`openspec/${String(filename).replace(/\\/g, '/')}`);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      dataVersion++;
      searchCache.clear();
      if (cliRunner.validationCache) cliRunner.validationCache.stale = true;
      broadcastUpdate();
    }, DEBOUNCE_MS);
  };

  const handleRequest = async (req, res) => {
    const requestUrl = new URL(req.url ?? '/', `http://${HOST}`);
    const pathname = requestUrl.pathname;
    if (!isAllowedHost(req.headers.host, port)) {
      sendJson(res, 403, { error: 'Недопустимый Host.' });
      return;
    }

    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if (origin !== `http://${req.headers.host}`) {
        sendJson(res, 403, { error: 'Недопустимое происхождение запроса.' });
        return;
      }
      if (!isTokenValid(req.headers['x-openspec-token'], authToken)) {
        sendJson(res, 403, { error: 'Недействительный токен сеанса.' });
        return;
      }
      req.openspecBody = await readJsonBody(req);
    }

    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const html = readFileSync(UI_HTML_PATH, 'utf8').replace('__OPENSPEC_SESSION_TOKEN__', authToken);
      sendText(res, 200, 'text/html; charset=utf-8', html, { 'Cache-Control': 'no-store' });
      return;
    }

    if (req.method === 'GET' && pathname === '/assets/ui-core.cjs') {
      sendText(res, 200, 'application/javascript; charset=utf-8', readFileSync(UI_CORE_PATH), {
        'Cache-Control': 'no-cache',
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/assets/help-content.cjs') {
      sendText(res, 200, 'application/javascript; charset=utf-8', readFileSync(HELP_CONTENT_PATH), {
        'Cache-Control': 'no-cache',
      });
      return;
    }

    if (req.method === 'GET' && ASSETS.has(pathname)) {
      sendText(
        res,
        200,
        'application/javascript; charset=utf-8',
        readFileSync(resolve(VENDOR_DIR, ASSETS.get(pathname))),
        { 'Cache-Control': 'public, max-age=31536000, immutable' },
      );
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      try {
        sendJson(res, 200, readSnapshot());
      } catch (err) {
        sendJson(res, 500, { error: err.message });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/coverage') {
      const rows = buildCoverage(scanOpenspecProject(root));
      sendJson(res, 200, { rows, total: rows.length, sessionId, dataVersion, sequence: ++snapshotSequence });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/search') {
      const query = String(requestUrl.searchParams.get('q') || '').trim();
      const scope = requestUrl.searchParams.get('scope') || 'all';
      if (!['all', 'changes', 'specs', 'tasks'].includes(scope)) {
        sendJson(res, 400, { error: 'Неизвестная область поиска.' });
        return;
      }
      const requestedLimit = Number(requestUrl.searchParams.get('limit') || 50);
      const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50;
      const key = `${dataVersion}:${scope}:${query.toLowerCase()}:${limit}`;
      let results = searchCache.get(key);
      if (!results) {
        results = searchProjectSnapshot(scanOpenspecProject(root), { query, scope, limit });
        searchCache.set(key, results);
        if (searchCache.size > 50) searchCache.delete(searchCache.keys().next().value);
      }
      sendJson(res, 200, { results, total: results.length, sessionId, dataVersion, sequence: ++snapshotSequence });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/archive') {
      const rawLimit = requestUrl.searchParams.get('limit');
      const limit = rawLimit === null ? 50 : Number(rawLimit);
      if (!Number.isInteger(limit) || limit < 1) {
        sendJson(res, 400, { error: 'Некорректный размер страницы.' });
        return;
      }
      const pageSize = Math.min(limit, 100);
      const snapshot = scanOpenspecProject(root, { summary: true });
      const archived = snapshot.changes.filter((item) => item.archived);
      const cursor = requestUrl.searchParams.get('cursor');
      let start = 0;
      if (cursor) {
        const cursorIndex = archived.findIndex((item) => item.folder === cursor);
        if (cursorIndex < 0) {
          sendJson(res, 400, { error: 'Курсор архива не найден.' });
          return;
        }
        start = cursorIndex + 1;
      }
      const items = archived.slice(start, start + pageSize);
      const hasMore = start + pageSize < archived.length;
      sendJson(res, 200, {
        items,
        total: archived.length,
        nextCursor: hasMore ? items.at(-1)?.folder || null : null,
        sessionId,
        dataVersion,
        sequence: ++snapshotSequence,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/change') {
      const id = requestUrl.searchParams.get('id');
      const snapshot = scanOpenspecProject(root);
      const change = snapshot.changes.find((item) => item.folder === id || item.id === id);
      if (!change) {
        sendJson(res, 404, { error: 'Изменение не найдено.' });
        return;
      }
      sendJson(res, 200, { change, sessionId, sequence: ++snapshotSequence });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/spec') {
      const cap = requestUrl.searchParams.get('cap');
      const snapshot = scanOpenspecProject(root);
      const spec = snapshot.specs.find((item) => item.cap === cap);
      if (!spec) {
        sendJson(res, 404, { error: 'Спецификация не найдена.' });
        return;
      }
      sendJson(res, 200, { spec, sessionId, sequence: ++snapshotSequence });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/validation') {
      sendJson(res, 200, {
        ...(cliRunner.validationCache || { report: null, checkedAt: null, stale: false }),
        running: cliRunner.active.has('__project__'),
        dataVersion,
        sequence: ++snapshotSequence,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/operations') {
      sendJson(res, 200, { operations: journal.list() });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(': connected\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/changes') {
      const result = await cliRunner.create(req.openspecBody.name, req.openspecBody.schema);
      sendJson(res, 200, { ...result, state: readSnapshot() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/validate-all') {
      const result = await cliRunner.validateAll();
      sendJson(res, 200, { ...result, state: readSnapshot() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/validate') {
      const result = await cliRunner.validate(req.openspecBody.change);
      sendJson(res, 200, { ...result, state: readSnapshot() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/preview-archive') {
      const result = await cliRunner.previewArchive(req.openspecBody.change, {
        compare: (sandbox) => comparePreviewDirectories(root, sandbox.directory),
      });
      sendJson(res, 200, { ...result, state: readSnapshot() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/archive') {
      const result = await cliRunner.archive(req.openspecBody.change);
      sendJson(res, 200, { ...result, state: readSnapshot() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/tasks') {
      const payload = req.openspecBody;
      const journalId = journal.start({
        type: 'task',
        change: payload.change,
        command: `tasks.md [${payload.ref}] → ${payload.done ? 'x' : ' '}`,
      });
      try {
        const result = setTaskCompletion(root, payload);
        journal.finish(journalId, 'success', result);
        const fullSnapshot = scanOpenspecProject(root);
        const change = fullSnapshot.changes.find((item) => item.folder === payload.change);
        sendJson(res, 200, { ...result, change, state: readSnapshot() });
      } catch (error) {
        journal.finish(journalId, error.statusCode === 409 ? 'conflict' : 'error', { error: error.message });
        throw error;
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/shutdown') {
      sendJson(res, 200, { ok: true }, () => {
        void close();
      });
      return;
    }

    sendText(res, 404, 'text/plain; charset=utf-8', 'Not found');
  };

  const server = createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      if (res.headersSent) {
        res.end();
        return;
      }
      sendJson(res, err.statusCode || 500, { error: err.message });
    });
  });
  const port = await listenWithPort(server, options.port);
  const url = `http://localhost:${port}`;
  const stateFile = getStateFilePath(root);

  try {
    watcher = watch(openspecDir, { recursive: true }, (_eventType, filename) => scheduleUpdate(filename));
    watcher.on('error', () => {});
  } catch {
    watcher = null;
  }

  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(
    stateFile,
    `${JSON.stringify(
      {
        pid: process.pid,
        port,
        host: HOST,
        projectDir: root,
        url,
        token: authToken,
        startedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  chmodSync(stateFile, 0o600);

  const close = () => {
    if (!closePromise) {
      closePromise = (async () => {
        clearTimeout(debounceTimer);
        if (watcher) watcher.close();
        cliRunner.cancelAll?.();
        for (const client of clients) client.end();
        clients.clear();
        const closed = new Promise((resolveClose) => server.close(() => resolveClose()));
        server.closeIdleConnections?.();
        server.closeAllConnections?.();
        await closed;
        removeFile(stateFile);
      })();
    }
    return closePromise;
  };

  if (options.openBrowser !== false) {
    openInBrowser(url);
  }

  return { server, port, url, stateFile, authToken, close };
}

function readStateFile(stateFile) {
  try {
    return JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Проверяет, что по адресу состояния отвечает веб-панель (GET /api/state → 200).
 */
async function isServerAlive(port) {
  try {
    const res = await fetch(`http://${HOST}:${port}/api/state`, { signal: AbortSignal.timeout(500) });
    return res.status === 200;
  } catch {
    return false;
  }
}

/**
 * Запускает веб-панель в отвязанном фоновом процессе и ждёт готовности по state-файлу.
 * Если сервер для проекта уже жив, возвращает его данные без повторного запуска.
 *
 * @param {string} projectDir
 * @param {object} [options]
 * @param {number} [options.port] Явный порт (0 — любой свободный)
 * @param {boolean} [options.openBrowser=true] Открыть браузер
 */
export async function startDetachedWebServer(projectDir, options = {}) {
  const root = resolve(projectDir);
  // Бросает NO_OPENSPEC_DIR (exitCode 1), если openspec/ отсутствует
  scanOpenspecProject(root);

  const stateFile = getStateFilePath(root);
  const previous = readStateFile(stateFile);
  if (previous?.port && (await isServerAlive(previous.port))) {
    return {
      alreadyRunning: true,
      port: previous.port,
      pid: previous.pid,
      url: previous.url || `http://localhost:${previous.port}`,
      stateFile,
    };
  }
  removeFile(stateFile);

  const args = [
    CLI_PATH,
    'start',
    'web',
    root,
    ...(options.port !== undefined ? ['--port', String(options.port)] : []),
    ...(options.openBrowser === false ? ['--no-open'] : []),
  ];
  const child = spawn(process.execPath, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();

  const deadline = Date.now() + DETACH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const state = readStateFile(stateFile);
    if (state?.port && (await isServerAlive(state.port))) {
      return {
        alreadyRunning: false,
        port: state.port,
        pid: state.pid,
        url: state.url,
        stateFile,
      };
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, DETACH_POLL_MS));
  }
  const err = new Error('Фоновый веб-сервер OpenSpec RU не ответил в отведённое время.');
  err.exitCode = 1;
  throw err;
}

/**
 * Останавливает веб-панель, запущенную для проекта, через POST /api/shutdown.
 */
export async function stopWebServer(projectDir) {
  const stateFile = getStateFilePath(projectDir);
  const notFound = {
    ok: false,
    exitCode: 1,
    message: 'Запущенный веб-сервер OpenSpec RU в этом репозитории не найден.',
  };
  if (!existsSync(stateFile)) return notFound;

  let state;
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    state = null;
  }
  if (!state?.port || !state?.token) {
    return {
      ok: false,
      exitCode: 1,
      message: 'Файл состояния веб-панели устарел или не содержит токен сеанса. Остановите этот старый процесс вручную.',
    };
  }

  let response;
  try {
    response = await fetch(`http://${HOST}:${state.port}/api/shutdown`, {
      method: 'POST',
      headers: {
        Origin: `http://${HOST}:${state.port}`,
        'X-OpenSpec-Token': state.token,
      },
    });
  } catch {
    return {
      ok: false,
      exitCode: 1,
      message: 'Не удалось подключиться к веб-серверу OpenSpec RU.',
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      exitCode: 1,
      message: `Веб-сервер отклонил остановку (HTTP ${response.status}).`,
    };
  }
  removeFile(stateFile);
  return {
    ok: true,
    exitCode: 0,
    port: state.port,
    pid: state.pid,
    message: `Веб-сервер OpenSpec RU (порт ${state.port}) остановлен.`,
  };
}
