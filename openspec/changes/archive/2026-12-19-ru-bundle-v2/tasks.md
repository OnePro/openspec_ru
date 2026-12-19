# Задачи: Русский бандл артефактов OpenSpec v2 (C2)

- [x] 1.1 Обновить `tools/web/ui-skill-template.mjs`: оставить только `skills/openspec-ui/SKILL.md`, убрать `/opsx:ui` и `opsx ui`
- [x] 1.2 Обновить `tools/lib/tool-layouts.mjs` и `tools/lib/tool-layouts.test.mjs` под модель v2 (без `commandsDir`, без `amazon-q`, поддержка `bundle-meta` v2)
- [x] 1.3 Перестроить `tools/build-ru.mjs`: сбор EN/RU SHA-256 отпечатков, экспорт `tools`/`retiredTools`/`skillFiles` в `bundle-meta.json` (`bundleFormat: 2`), удаление `commands/` и `tool-skills/`, гейты на кириллицу и отсутствие `/opsx[:\-]`
- [x] 1.4 Запустить `npm run build:ru` и проверить содержимое `dist-ru/skills/**` и `dist-ru/bundle-meta.json`
- [x] 1.5 Прогнать тесты `tools/lib/tool-layouts.test.mjs` и проверить отсутствие `/opsx[:\-]` в `dist-ru/`
