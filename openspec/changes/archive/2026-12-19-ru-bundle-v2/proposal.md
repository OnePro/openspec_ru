# Предложение: Русский бандл артефактов OpenSpec v2 (C2)

## Зачем

В OpenSpec v2.0–v2.4 удалены slash-команды `/opsx:*`, все 13 встроенных скиллов (включая роутер `openspec` с подкаталогом `references/`) унифицированы в канонический формат `skills/<name>/**` без дубликатов по инструментам, а реестр инструментов (`AI_TOOLS`, `RETIRED_TOOLS`, глобальные и проектные каталоги) расширен и обновлён (в частности, выведен из поддержки Amazon Q Developer). Текущий `tools/build-ru.mjs` генерирует устаревшие `dist-ru/commands/`, `dist-ru/tool-skills/` и проверяет наличие `/opsx:*`, что несовместимо с v2.4.1.

## Что меняется

- Перестраивается `tools/build-ru.mjs` под модель v2:
  - до наложения RU-overlay собираются SHA-256 отпечатки чистых английских файлов из `skills/**` апстрима;
  - после наложения `ru/**`, `pnpm build` и `pnpm run generate:skills` в `dist-ru/skills/` попадают все 13 русских скиллов (включая `openspec/SKILL.md` и `openspec/references/*.md`) и собственный скилл `openspec-ui/SKILL.md`;
  - каталоги `dist-ru/commands/` и `dist-ru/tool-skills/` удаляются;
  - проверяется, что каждый файл в `dist-ru/skills/**` содержит кириллицу и не содержит устаревших вызовов `/opsx[:\-]`;
  - в `dist-ru/bundle-meta.json` (формат v2) записываются: `bundleFormat: 2`, `skills`, `skillFiles`, `fingerprints: { en, ru }`, извлечённая из апстрима таблица `tools` (с `projectSkillsDir`, `globalSkillsDir`, `universal`) и `retiredTools`.
- Обновляется `tools/web/ui-skill-template.mjs`: скилл `openspec-ui` поставляется только как skill (`skills/openspec-ui/SKILL.md`), без slash-команды `ui` и упоминаний `opsx ui`.
- Обновляется `tools/lib/tool-layouts.mjs` (и тесты) под модель v2 (без `commandsDir`, без retired `amazon-q`, с чтением актуальных метаданных из `bundle-meta.json`).

## Возможности

### Изменяемые возможности
- `ru-artifact-bundle`: канонический бандл v2 (`dist-ru/skills/**`, `dist-ru/schemas/**`, `dist-ru/bundle-meta.json` v2 с отпечатками и реестром инструментов из апстрима), удаление требования пререндера `/opsx:*` команд.
- `web-ui-dashboard`: скилл `openspec-ui` без удалённой в v2 slash-команды `/opsx:ui`.

## Влияние

- Файлы: `tools/build-ru.mjs`, `tools/web/ui-skill-template.mjs`, `tools/lib/tool-layouts.mjs`, `tools/lib/tool-layouts.test.mjs`, `dist-ru/**`.
- Соседний шаг C3 (`patcher-v2-scopes`) потребляет `dist-ru/bundle-meta.json` v2 и `dist-ru/skills/**`.
