import { test } from 'node:test';
import assert from 'node:assert/strict';
import help from './help-content.cjs';

test('help content: все разделы имеют подробное описание и поисковые слова', () => {
  assert.ok(help.topics.length >= 20);
  for (const topic of help.topics) {
    assert.match(topic.id, /^[a-z-]+$/);
    assert.ok(topic.title.length > 5, topic.id);
    assert.ok(topic.summary.length > 30, topic.id);
    assert.ok(topic.details.length > 250, topic.id);
    assert.ok(topic.keywords.length > 5, topic.id);
    assert.equal(help.byId[topic.id], topic);
  }
  for (const id of ['welcome', 'board', 'tasks', 'validation', 'coverage', 'preview', 'security', 'shortcuts']) {
    assert.ok(help.byId[id], id);
  }
});
