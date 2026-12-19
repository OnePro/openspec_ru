# Дизайн: Русский бандл артефактов OpenSpec v2 (C2)

## Контекст

В OpenSpec v2.4.1 `scripts/generate-skillssh.mjs` (`pnpm run generate:skills`) генерирует единый канонический набор скиллов в `skills/<name>/{SKILL.md,references/*.md}` через `generateSkillFiles(..., transformToSharedSkillReferences)` с вырезанным `generatedBy`. Все агенты (глобально и в проекте через `.agents/skills/` + симлинки) читают этот канонический формат (кроме `eve`, который убирает поле `allowed-tools` из frontmatter).

## Решения

1. **Каноническая раскладка `dist-ru/`:**
   - `dist-ru/skills/<skill>/**` — 13 встроенных скиллов (включая `openspec/references/*.md`) + `openspec-ui/SKILL.md`.
   - `dist-ru/schemas/**` — русские схемы `spec-driven`.
   - `dist-ru/bundle-meta.json` — метаданные v2 (`bundleFormat: 2`).
   - `dist-ru/commands/` и `dist-ru/tool-skills/` полностью упраздняются.
2. **Сбор EN и RU SHA-256 отпечатков на этапе `build-ru`:**
   - После `git checkout <commit>` и до `overlay()` скрипт читает все файлы из `.cache/upstream/skills/**`, нормализует BOM/CRLF и вычисляет SHA-256 → `fingerprints.en["<skill>/<relPath>"]`.
   - После `generate:skills` и добавления `openspec-ui` вычисляет SHA-256 по всем файлам `dist-ru/skills/**` → `fingerprints.ru["<skill>/<relPath>"]`.
3. **Извлечение реестра инструментов из апстрима:**
   - Из собранного `.cache/upstream/dist/core/config.js` импортируются `AI_TOOLS`, `RETIRED_TOOLS`, `OPENSPEC_SKILL_NAMES`, `installerAgent`.
   - Для каждого инструмента записывается `{ id, name, projectSkillsDir, globalSkillsDir, universal }` (где `globalSkillsDir`, начинающийся с `os.homedir()`, нормализуется в `~/...` для переносимости между машинами!).
4. **Строгие гейты качества в `build-ru.mjs`:**
   - Присутствуют все 13 имён из `OPENSPEC_SKILL_NAMES` + `openspec-ui`.
   - Каждый файл в `dist-ru/skills/**` содержит кириллицу и не содержит `/opsx[:\-]`.
5. **Обновление `tools/web/ui-skill-template.mjs`:**
   - Убрать `renderUiCommand`, `UI_COMMAND_ID` и упоминания `opsx ui`.
   - `buildUiArtifacts()` возвращает только `[{ path: 'skills/openspec-ui/SKILL.md', content: renderUiSkill(version) }]`.
6. **Обновление `tools/lib/tool-layouts.mjs`:**
   - Сохранить экспорт `SKILL_FILE` и хелперы, перевести на v2-структуру (единый `.agents/skills`, без `commandsDir` и без `amazon-q`), добавить хелпер для чтения каталогов инструментов из `bundle-meta.json`.

## Риски

- **Пути `globalSkillsDir` из пакета `skills` могут содержать абсолютный путь текущего пользователя (`/Users/egor/...`):** при записи в `bundle-meta.json` обязательно заменять префикс `os.homedir()` на `~` и нормализовать разделители на `/` (POSIX), чтобы бандл был переносим на Linux/macOS/Windows.
