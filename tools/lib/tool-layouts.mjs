// Единый источник правды: раскладки основных AI-инструментов (OpenSpec v2.4.2).
// В v2 нет slash-команд: все инструменты читают канонические скиллы
// (`.agents/skills/` в проекте и глобальные каталоги инструментов).
// Полный реестр инструментов апстрима build-ru записывает в dist-ru/bundle-meta.json;
// patcher (tools/apply/) читает его через resolveToolLayoutsFromMeta().

import { posix } from 'node:path';

export const SKILL_FILE = 'SKILL.md';
export const SHARED_SKILLS_DIR = '.agents/skills';
export const GLOBAL_SHARED_SKILLS_DIR = '~/.agents/skills';

/** Основные инструменты (значения совпадают с installerAgent апстрима v2.4.2). */
export const TOOL_LAYOUTS = Object.freeze([
  { id: 'claude', name: 'Claude Code', projectSkillsDir: '.claude/skills', globalSkillsDir: '~/.claude/skills', universal: false },
  { id: 'cursor', name: 'Cursor', projectSkillsDir: SHARED_SKILLS_DIR, globalSkillsDir: '~/.cursor/skills', universal: true },
  { id: 'github-copilot', name: 'GitHub Copilot', projectSkillsDir: SHARED_SKILLS_DIR, globalSkillsDir: '~/.copilot/skills', universal: true },
  { id: 'codex', name: 'Codex', projectSkillsDir: SHARED_SKILLS_DIR, globalSkillsDir: GLOBAL_SHARED_SKILLS_DIR, universal: true },
  { id: 'gemini', name: 'Gemini CLI', projectSkillsDir: SHARED_SKILLS_DIR, globalSkillsDir: '~/.gemini/skills', universal: true },
].map((t) => Object.freeze(t)));

export const TOOL_IDS = Object.freeze(TOOL_LAYOUTS.map((t) => t.id));

/**
 * Реестр инструментов из bundle-meta.json (bundleFormat 2) с валидацией формы.
 * Возвращает замороженный массив { id, name, projectSkillsDir, globalSkillsDir, universal }.
 */
export function resolveToolLayoutsFromMeta(meta) {
  if (!meta || meta.bundleFormat !== 2 || !Array.isArray(meta.tools)) {
    throw new Error('tool-layouts: bundle-meta.json не формата 2 или без реестра tools');
  }
  return Object.freeze(meta.tools.map((t) => {
    if (typeof t?.id !== 'string' || typeof t.projectSkillsDir !== 'string') {
      throw new Error(`tool-layouts: некорректная запись инструмента ${JSON.stringify(t)}`);
    }
    return Object.freeze({
      id: t.id,
      name: t.name ?? t.id,
      projectSkillsDir: t.projectSkillsDir,
      globalSkillsDir: t.globalSkillsDir ?? null,
      universal: Boolean(t.universal),
    });
  }));
}

export function getLayout(id, layouts = TOOL_LAYOUTS) {
  const layout = layouts.find((t) => t.id === id);
  if (!layout) throw new Error(`tool-layouts: неизвестный инструмент ${id}`);
  return layout;
}

/** Путь SKILL.md (posix): <skillsDir>/<skillDirName>/SKILL.md. */
export function skillPath(skillsDir, skillDirName) {
  return posix.join(skillsDir, skillDirName, SKILL_FILE);
}
