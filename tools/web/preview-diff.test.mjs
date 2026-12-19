import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { comparePreviewDirectories, parseRequirementBlocks } from './preview-diff.mjs';

function write(root, relative, content) {
  const path = resolve(root, relative);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

test('5.4 preview diff: классифицирует файлы и сопоставляет требования без line-diff', () => {
  const root = mkdtempSync(join(tmpdir(), 'openspec-ru-preview-diff-'));
  const before = resolve(root, 'before');
  const after = resolve(root, 'after');
  try {
    const oldText = '# cap\n\n### Requirement: Изменённое\nСтарый текст.\n\n#### Scenario: Старый\n- **WHEN** старое\n- **THEN** старое\n\n### Requirement: Удалённое\nУдалить.\n\n### Requirement: Старое имя\nОдинаковое тело.\n';
    const newText = '# cap\n\n### Requirement: Изменённое\nНовый текст.\n\n#### Scenario: Новый\n- **WHEN** новое\n- **THEN** новое\n\n### Requirement: Новое имя\nОдинаковое тело.\n\n### Requirement: Добавленное\nДобавить.\n';
    write(before, 'openspec/specs/cap/spec.md', oldText);
    write(after, 'openspec/specs/cap/spec.md', newText);
    write(after, 'openspec/specs/created/spec.md', '### Requirement: Первое\nТекст.\n');
    write(before, 'openspec/specs/deleted/spec.md', '### Requirement: Удалённое\nТекст.\n');
    write(after, 'openspec/changes/archive/2026-01-01-demo/proposal.md', '# Архив\n');

    const result = comparePreviewDirectories(before, after);
    const cap = result.specs.find((spec) => spec.cap === 'cap');
    assert.deepEqual(cap.requirements.map((requirement) => requirement.operation).sort(), ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']);
    assert.equal(cap.requirements.find((requirement) => requirement.operation === 'RENAMED').to, 'Новое имя');
    assert.match(cap.requirements.find((requirement) => requirement.operation === 'MODIFIED').after, /Новый текст/);
    assert.equal(result.specs.find((spec) => spec.cap === 'created').status, 'created');
    assert.equal(result.specs.find((spec) => spec.cap === 'deleted').status, 'deleted');
    assert.equal(result.files.find((file) => file.path.includes('archive')).status, 'archived');
    assert.equal(parseRequirementBlocks(oldText).size, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
