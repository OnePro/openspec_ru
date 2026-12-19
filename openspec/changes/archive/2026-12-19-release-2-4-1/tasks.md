# Задачи: Подготовка релиза openspec-ru 2.4.1 (C5)

- [x] 1.1 Поднять версию до `2.4.1` в `package.json`, `package-lock.json` и `tools/apply/package.json` (обновив `engines.node` и описание)
- [x] 1.2 Добавить секцию `## [2.4.1] — 2026-12-19` в `CHANGELOG.md` и обновить вводный пример версии
- [x] 1.3 Обновить `README.md` под OpenSpec `v2.4.1` (глобальные/проектные скиллы, `--scope`, `/openspec`, `/openspec-ui`, безопасный `update`, `#v1.16.0` для 1.x)
- [x] 1.4 Исправить хардкод `'openspec_ru'` и `'v1.16.0'` в `tools/web/scanner.test.mjs`
- [x] 1.5 Пересобрать `dist-ru/` (`npm run build:ru`) и сайт (`npm run build:website:ru`)
- [x] 1.6 Прогнать полный набор проверок: `npm test`, `npm run validate:ru`, `npm run lint:glossary`, `npm run drift:check`, `npm run release:check -- --tag v2.4.1`
