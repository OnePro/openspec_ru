import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDeltaRequirements, buildCoverage } from './coverage.mjs';

test('4.1 delta parser: читает операции, русские названия, FROM/TO и unknown', () => {
  const entries = parseDeltaRequirements(`## ADDED Requirements\n### Requirement: Новое требование\nТекст.\n## MODIFIED Requirements\n### Requirement: Старое\nТекст.\n## REMOVED Requirements\n### Requirement: Удаляемое\n## RENAMED Requirements\nFROM: Старое имя\nTO: Новое имя\n## STRANGE Requirements\n### Requirement: Нестандартное\n`);
  assert.deepEqual(entries.map((entry) => entry.operation), ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED', 'UNKNOWN']);
  assert.equal(entries[3].title, 'Старое имя');
  assert.equal(entries[3].to, 'Новое имя');
});

test('4.1 coverage: находит вложенные возможности, новые specs и пересечения ADDED/MODIFIED', () => {
  const delta = (title, operation = 'ADDED') => `## ${operation} Requirements\n### Requirement: ${title}\nТекст.\n`;
  const state = {
    specs: [{ cap: 'nested/cap', path: 'openspec/specs/nested/cap/spec.md', src: '### Requirement: Общее\n' }],
    changes: [
      { id: 'one', archived: null, specFiles: [{ cap: 'nested/cap', path: 'one', src: delta('Общее', 'MODIFIED') }] },
      { id: 'two', archived: null, specFiles: [{ cap: 'nested/cap', path: 'two', src: delta('Общее', 'MODIFIED') }, { cap: 'new-cap', path: 'new', src: delta('Новое') }] },
      { id: 'three', archived: null, specFiles: [{ cap: 'nested/cap', path: 'three', src: delta('Другое', 'ADDED') }] },
    ],
  };
  const rows = buildCoverage(state);
  const nested = rows.find((row) => row.cap === 'nested/cap');
  assert.equal(nested.hasMain, true);
  assert.equal(nested.changes.length, 3);
  assert.deepEqual(nested.conflicts[0].changes, ['one', 'two']);
  assert.equal(rows.find((row) => row.cap === 'new-cap').hasMain, false);
  assert.equal(nested.conflicts.length, 1);
});
