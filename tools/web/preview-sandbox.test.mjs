import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { computeSourceRevision, createOpenspecSandbox, withOpenspecSandbox } from './preview-sandbox.mjs';

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'openspec-ru-sandbox-test-'));
  const file = resolve(dir, 'openspec/changes/demo/specs/cap/spec.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '## ADDED Requirements\n');
  return { dir, file };
}

test('5.1 sandbox: копирует обычные файлы, сохраняет ревизию и очищается в finally', async () => {
  const { dir } = fixture();
  let sandboxPath;
  try {
    const revision = computeSourceRevision(dir);
    await withOpenspecSandbox(dir, async (sandbox) => {
      sandboxPath = sandbox.directory;
      assert.equal(sandbox.sourceRevision, revision);
      assert.equal(readFileSync(resolve(sandbox.openspecDir, 'changes/demo/specs/cap/spec.md'), 'utf8'), '## ADDED Requirements\n');
      if (process.platform !== 'win32') assert.equal(statSync(sandbox.directory).mode & 0o777, 0o700);
    });
    assert.equal(existsSync(sandboxPath), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('5.1 sandbox: отклоняет symlink и изменение исходников во время копирования', async () => {
  const linked = fixture();
  let linkedSandbox;
  try {
    symlinkSync(linked.file, resolve(linked.dir, 'openspec/link.md'));
    assert.throws(() => createOpenspecSandbox(linked.dir, { onCreated: (path) => { linkedSandbox = path; } }), /Символические ссылки/);
    assert.equal(linkedSandbox, undefined);
  } finally {
    rmSync(linked.dir, { recursive: true, force: true });
  }

  const changed = fixture();
  let changedSandbox;
  try {
    assert.throws(() => createOpenspecSandbox(changed.dir, {
      onCreated: (path) => { changedSandbox = path; },
      afterCopy: () => writeFileSync(changed.file, 'Внешняя правка'),
    }), (error) => error.statusCode === 409);
    assert.equal(existsSync(changedSandbox), false);
  } finally {
    rmSync(changed.dir, { recursive: true, force: true });
  }
});
