import { randomUUID } from 'node:crypto';

export class OperationJournal {
  constructor(limit = 100) {
    this.limit = limit;
    this.records = [];
  }

  start({ type, change, command }) {
    const record = {
      id: randomUUID(),
      type,
      change: change || '',
      command: command || '',
      status: 'running',
      startedAt: new Date().toISOString(),
      endedAt: null,
      exitCode: null,
      stdout: '',
      stderr: '',
    };
    this.records.unshift(record);
    if (this.records.length > this.limit) this.records.length = this.limit;
    return record.id;
  }

  finish(id, status, result = {}) {
    const record = this.records.find((item) => item.id === id);
    if (!record) return;
    record.status = status;
    record.endedAt = new Date().toISOString();
    record.exitCode = result.exitCode ?? null;
    record.stdout = String(result.stdout || '');
    record.stderr = String(result.stderr || result.error || '');
  }

  list() {
    return this.records.map((record) => ({ ...record }));
  }
}
