// Генератор русского скилла openspec-ui (канонический формат OpenSpec v2).
// Выход — dist-ru/skills/openspec-ui/SKILL.md; патчер tools/apply/index.mjs
// ставит его рядом с остальными скиллами. Slash-команд в v2 нет.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const UI_SKILL_DIR = 'openspec-ui';

const SKILL_DESCRIPTION =
  'Открыть или остановить локальную веб-панель OpenSpec RU со спецификациями и канбан-доской изменений. Используйте, когда пользователь просит «открой спеки», «открой панель со спецификациями», «покажи доску изменений», «запусти веб-панель», «открой openspec ui», «закрой панель», «останови веб-сервер» или вызывает «/openspec-ui».';

const BODY = [
  'Откройте локальную веб-панель OpenSpec RU (спецификации и канбан-доску изменений) или остановите её.',
  '',
  '**Выберите действие по запросу пользователя:**',
  '- открыть или запустить панель («открой спеки», «покажи доску изменений», «запусти веб-панель», «открой openspec ui», `/openspec-ui`) — раздел «Открыть панель»;',
  '- закрыть или остановить панель («закрой панель», «закрой спеки», «останови веб-сервер») — раздел «Остановить панель».',
  '',
  'Если действие не названо, открывайте панель.',
  '',
  'Если пользователь передал `--port <N>`, добавьте `--port <N>` к команде запуска.',
  '',
  '## Открыть панель',
  '',
  '1. Выполните в корне репозитория команду запуска в фоновом режиме (`--detach`), чтобы не блокировать сессию:',
  '   - если в репозитории есть `tools/apply/cli.mjs`: `node tools/apply/cli.mjs start web --detach`;',
  '   - иначе: `npx --yes github:OnePro/openspec_ru start web --detach`.',
  '2. Команда завершается сразу. Сообщите пользователю URL из её вывода (например, `http://localhost:3000`) и PID процесса.',
  '3. Напомните, что остановить панель можно кнопкой выключения в шапке браузера или попросив «закрой спеки».',
  '',
  'Если каталога `openspec/` нет, команда завершится с кодом 1. Сообщите об этом и предложите выполнить `openspec init`; не создавайте `openspec/` вручную.',
  '',
  '## Остановить панель',
  '',
  'Выполните в корне репозитория:',
  '- `node tools/apply/cli.mjs stop web`, либо',
  '- `npx --yes github:OnePro/openspec_ru stop web`.',
  '',
  'Сообщите результат: сервер остановлен или запущенный сервер для этого репозитория не найден.',
].join('\n');

/** Полный текст SKILL.md для openspec-ui. */
export function renderUiSkill(version = '2.4.1') {
  return [
    '---',
    `name: ${UI_SKILL_DIR}`,
    `description: ${SKILL_DESCRIPTION}`,
    'allowed-tools: Bash(npx:*), Bash(openspec-ru:*), Bash(node:*)',
    'license: MIT',
    'compatibility: Requires Node.js 22.20+.',
    'metadata:',
    '  author: openspec-ru',
    '  version: "1.0"',
    '---',
    '',
    BODY,
    '',
  ].join('\n');
}

/** UI-файлы относительно корня dist-ru/: только skills/openspec-ui/SKILL.md. */
export function buildUiArtifacts(version = '2.4.1') {
  return [{ path: `skills/${UI_SKILL_DIR}/SKILL.md`, content: renderUiSkill(version) }];
}

/** Записывает UI-артефакты в каталог бандла (dist-ru/). Возвращает относительные пути. */
export function writeUiArtifacts(distDir, version = '2.4.1') {
  const written = [];
  for (const file of buildUiArtifacts(version)) {
    const dest = resolve(distDir, file.path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, file.content, 'utf8');
    written.push(file.path);
  }
  return written;
}
