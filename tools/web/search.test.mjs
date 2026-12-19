import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchProjectSnapshot } from './search.mjs';

const state = {
  changes: [{
    id: 'demo', folder: 'demo', dirPath: 'openspec/changes/demo',
    artifacts: [{ id: 'proposal', file: 'proposal.md' }, { id: 'tasks', file: 'tasks.md' }],
    files: { proposal: '# План\n\nУникальный игла-текст', tasks: '- [ ] Игла в задачах' },
    specFiles: [{ cap: 'nested/cap', path: 'openspec/changes/demo/specs/nested/cap/spec.md', src: 'Игла в дельте' }],
  }],
  specs: [{ cap: 'nested/cap', path: 'openspec/specs/nested/cap/spec.md', src: 'Основная игла спецификации' }],
};

test('2.3 search: ищет содержимое, области и ограничивает результаты', () => {
  const all = searchProjectSnapshot(state, { query: 'игла' });
  assert.equal(all.length, 4);
  assert.ok(all.every((result) => result.snippet.length > 0));
  assert.equal(searchProjectSnapshot(state, { query: 'игла', scope: 'tasks' }).length, 1);
  assert.equal(searchProjectSnapshot(state, { query: 'игла', scope: 'specs' })[0].type, 'spec');
  assert.equal(searchProjectSnapshot(state, { query: 'игла', limit: 2 }).length, 2);
  assert.deepEqual(searchProjectSnapshot(state, { query: '' }), []);
});
