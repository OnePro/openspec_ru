import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOOL_LAYOUTS, TOOL_IDS, SKILL_FILE, SHARED_SKILLS_DIR, GLOBAL_SHARED_SKILLS_DIR,
  getLayout, skillPath, resolveToolLayoutsFromMeta,
} from './tool-layouts.mjs';

test('основные инструменты v2', () => {
  assert.deepEqual([...TOOL_IDS], ['claude', 'cursor', 'github-copilot', 'codex', 'gemini']);
  assert.equal(SKILL_FILE, 'SKILL.md');
  assert.equal(SHARED_SKILLS_DIR, '.agents/skills');
  assert.equal(GLOBAL_SHARED_SKILLS_DIR, '~/.agents/skills');
});

test('нет amazon-q и slash-команд', () => {
  assert.ok(!TOOL_IDS.includes('amazon-q'));
  assert.throws(() => getLayout('amazon-q'));
  for (const layout of TOOL_LAYOUTS) {
    assert.deepEqual(
      Object.keys(layout).sort(),
      ['globalSkillsDir', 'id', 'name', 'projectSkillsDir', 'universal'],
    );
    assert.ok(!JSON.stringify(layout).includes('opsx'));
  }
});

test('пути skills', () => {
  assert.equal(skillPath('.agents/skills', 'openspec-explore'), '.agents/skills/openspec-explore/SKILL.md');
  assert.equal(skillPath('.claude/skills', 'openspec'), '.claude/skills/openspec/SKILL.md');
  assert.equal(skillPath(getLayout('claude').projectSkillsDir, 'openspec-ui'), '.claude/skills/openspec-ui/SKILL.md');
});

test('resolveToolLayoutsFromMeta читает bundle-meta v2', () => {
  const layouts = resolveToolLayoutsFromMeta({
    bundleFormat: 2,
    tools: [{ id: 'eve', name: 'Eve', projectSkillsDir: 'agent/skills', globalSkillsDir: null, universal: false }],
  });
  assert.deepEqual(layouts[0], {
    id: 'eve', name: 'Eve', projectSkillsDir: 'agent/skills', globalSkillsDir: null, universal: false,
  });
  assert.throws(() => resolveToolLayoutsFromMeta({ bundleFormat: 1, tools: [] }));
  assert.throws(() => resolveToolLayoutsFromMeta({ bundleFormat: 2, tools: [{}] }));
});

test('неизвестный инструмент', () => {
  assert.throws(() => getLayout('nope'));
});
