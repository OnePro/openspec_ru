# Предложение: Синхронизация переводов с OpenSpec v2.4.1 (C1)

## Зачем

Апстрим `Fission-AI/OpenSpec` перешёл с `v1.16.0` на `v2.4.1` (9 релизов: удаление `/opsx:*`, переход на единый каталог скиллов `.agents/skills/`, глобальные скиллы, роутер `/openspec` с подкаталогом `references/`, lifecycle actions, presets, выделенные checkouts хранилищ). Перед перестройкой сборочного бандла и патчера v2 нужно поднять привязку `upstream.json`, актуализировать `manifest.json`, перевести все изменённые и новые исходники апстрима и подтвердить, что русский overlay собирается поверх исходников `v2.4.1`.

## Что меняется

- Поднимается привязка в `upstream.json` до `v2.4.1` (`288182470c89874d098609396b98ce129ff4d4ab`) и пересидируется `manifest.json`.
- Удаляется отсутствующий в `v2.4.1` файл `src/core/templates/workflows/optional-workflow.ts` из `manifest.json` и `ru/src/core/templates/workflows/optional-workflow.ts`.
- Расширяется валидатор `tools/validate-translation.mjs` (и его тесты): помимо `/opsx:*`, проверяется сохранность идентификаторов скиллов v2 (`/openspec`, `/openspec-*`, `$openspec`, `$openspec-*`, `/skill:openspec*`).
- Переводятся 40 изменённых и 9 новых файлов (18 `templates`, 29 `docs-lab`, 2 `meta`), обновляются статусы и `base_blob_sha` в `manifest.json`.
- Подтверждается сборочный гейт `node tools/build-ru.mjs --skip-generate`, `npm run validate:ru`, `npm run lint:glossary` и `npm run drift:check`.

## Возможности

### Изменяемые возможности
- `llm-translation-pipeline`: детерминированная проверка сохранности идентификаторов скиллов v2 (`/openspec*`, `$openspec*`, `/skill:openspec*`) в дополнение к `/opsx:*`.

## Влияние

- Файлы: `upstream.json`, `manifest.json`, `glossary.md`, `tools/validate-translation.mjs`, `tools/validate-translation.test.mjs`, `ru/**`.
- Вне области C1: перестройка `dist-ru` (`build-ru` v2 — C2), патчер `tools/apply/` (C3), сборка сайта (C4) и выпуск релиза `2.4.1` (C5).
