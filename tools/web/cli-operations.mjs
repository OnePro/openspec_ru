import { spawn } from 'node:child_process';
import { scanOpenspecProject } from './scanner.mjs';
import { createOpenspecSandbox } from './preview-sandbox.mjs';

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function cliError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function parseValidationReport(stdout) {
  try {
    const report = JSON.parse(String(stdout || '').trim());
    if (!Array.isArray(report.items) || !report.summary || typeof report.summary !== 'object') return null;
    return report;
  } catch {
    return null;
  }
}

export class CliOperationRunner {
  constructor(projectDir, options = {}) {
    this.projectDir = projectDir;
    this.command = options.command || 'openspec';
    this.prefixArgs = options.prefixArgs || [];
    this.env = options.env || process.env;
    this.timeoutMs = options.timeoutMs ?? 120000;
    this.maxOutputChars = options.maxOutputChars ?? 65536;
    this.getSnapshot = options.getSnapshot || (() => scanOpenspecProject(projectDir));
    this.journal = options.journal || null;
    this.validationCache = null;
    this.sandboxOptions = options.sandboxOptions || {};
    this.children = new Map();
    this.previewSandboxes = new Map();
    this.active = new Map();
  }

  findChange(id) {
    const change = this.getSnapshot().changes.find((item) => !item.archived && (item.id === id || item.folder === id));
    if (!change) throw cliError('Активное изменение не найдено.', 404);
    return change;
  }

  create(name, schema) {
    if (!NAME_RE.test(name || '') || name.length > 64) throw cliError('Имя должно быть в kebab-case и содержать не более 64 символов.');
    const snapshot = this.getSnapshot();
    const schemaInfo = snapshot.schemas.find((item) => item.id === schema && item.valid);
    if (!schemaInfo) throw cliError('Выбранная схема недоступна.');
    if (snapshot.changes.some((item) => item.id === name || item.folder === name || item.folder.endsWith(`-${name}`))) {
      throw cliError('Изменение с таким именем уже существует.', 409);
    }
    return this.run('create', name, ['new', 'change', name, '--schema', schema, '--json']);
  }

  async validate(id) {
    const change = this.findChange(id);
    const result = await this.run('validate', change.id, ['validate', change.id, '--type', 'change', '--no-interactive', '--json']);
    if (this.validationCache) {
      const single = parseValidationReport(result.stdout);
      const item = single?.items?.[0] || (() => {
        try {
          const parsed = JSON.parse(result.stdout);
          return parsed && typeof parsed.id === 'string' ? parsed : null;
        } catch { return null; }
      })();
      if (item) {
        const index = this.validationCache.report.items.findIndex((entry) => entry.id === item.id && entry.type === item.type);
        if (index >= 0) this.validationCache.report.items[index] = item;
      }
    }
    return result;
  }

  async validateAll() {
    const result = await this.run('validate-all', '__project__', ['validate', '--all', '--json']);
    const report = parseValidationReport(result.stdout);
    if (report) {
      this.validationCache = { report, checkedAt: new Date().toISOString(), stale: false };
      const failed = report.summary.totals?.failed ?? report.items.filter((item) => !item.valid).length;
      return { ...result, report, reportAvailable: true, ok: failed === 0 };
    }
    return { ...result, report: null, reportAvailable: false, ok: false };
  }

  archive(id) {
    const change = this.findChange(id);
    if (!change.readyToArchive) throw cliError('Архивировать можно только активное изменение со всеми выполненными задачами.', 409);
    return this.run('archive', change.id, ['archive', change.id, '--yes', '--json']);
  }

  async previewArchive(id, options = {}) {
    const change = this.findChange(id);
    if (!change.readyToArchive) throw cliError('Предпросмотр доступен только для завершённого изменения.', 409);
    const sandbox = createOpenspecSandbox(this.projectDir, this.sandboxOptions);
    this.previewSandboxes.set(change.id, sandbox);
    try {
      const result = await this.run('preview-archive', change.id, ['archive', change.id, '--yes', '--json'], {
        cwd: sandbox.directory,
        redact: (value) => String(value).replaceAll(`/private${sandbox.directory}`, '<preview>').replaceAll(sandbox.directory, '<preview>'),
      });
      const preview = result.ok && options.compare ? await options.compare(sandbox) : null;
      return { ...result, sourceRevision: sandbox.sourceRevision, preview };
    } finally {
      this.previewSandboxes.delete(change.id);
      sandbox.cleanup();
    }
  }

  cancelAll() {
    for (const child of this.children.values()) child.kill();
    for (const sandbox of this.previewSandboxes.values()) sandbox.cleanup();
    this.previewSandboxes.clear();
  }

  async run(type, key, args, options = {}) {
    if (this.active.has(key)) throw cliError('Над этим изменением уже выполняется операция.', 409);
    this.active.set(key, type);
    const journalId = this.journal?.start({ type, change: key, command: ['openspec', ...args].join(' ') });
    try {
      let result = await this.spawnOperation(type, key, args, options.cwd || this.projectDir);
      if (options.redact) {
        result = { ...result, stdout: options.redact(result.stdout), stderr: options.redact(result.stderr) };
      }
      this.journal?.finish(journalId, result.ok ? 'success' : 'error', result);
      return result;
    } catch (error) {
      this.journal?.finish(journalId, 'error', { error: error.message });
      throw error;
    } finally {
      this.active.delete(key);
    }
  }

  spawnOperation(type, key, args, cwd) {
    const displayCommand = ['openspec', ...args].join(' ');
    return new Promise((resolveOperation) => {
      let child;
      try {
        child = spawn(this.command, [...this.prefixArgs, ...args], {
          cwd,
          shell: false,
          windowsHide: true,
          env: this.env,
        });
      } catch (error) {
        resolveOperation({ type, change: key, command: displayCommand, ok: false, exitCode: 127, stdout: '', stderr: error.message, timedOut: false });
        return;
      }
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let settled = false;
      this.children.set(key, child);
      const append = (current, chunk) => `${current}${chunk}`.slice(0, this.maxOutputChars);
      child.stdout.on('data', (chunk) => { stdout = append(stdout, chunk); });
      child.stderr.on('data', (chunk) => { stderr = append(stderr, chunk); });
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, this.timeoutMs);
      timer.unref();
      const finish = (exitCode, error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.children.delete(key);
        const message = error ? error.message : stderr;
        resolveOperation({
          type,
          change: key,
          command: displayCommand,
          ok: exitCode === 0 && !timedOut && !error,
          exitCode: timedOut ? 124 : exitCode ?? (error ? 127 : 1),
          stdout,
          stderr: timedOut ? `${message}\nОперация превысила тайм-аут.`.trim() : message,
          timedOut,
        });
      };
      child.once('error', (error) => finish(null, error));
      child.once('close', (code) => finish(code, null));
    });
  }
}
