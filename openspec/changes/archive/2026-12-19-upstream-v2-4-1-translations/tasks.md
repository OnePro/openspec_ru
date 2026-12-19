# Задачи: Синхронизация переводов с OpenSpec v2.4.1 (C1)

## 1. Привязка, манифест и валидатор

- [x] 1.1 Обновить `upstream.json` до `v2.4.1` (`288182470c89874d098609396b98ce129ff4d4ab`)
- [x] 1.2 Удалить `src/core/templates/workflows/optional-workflow.ts` из `manifest.json` и `ru/src/core/templates/workflows/optional-workflow.ts`
- [x] 1.3 Запустить `npm run manifest:seed` для добавления 9 новых файлов и обновления блока `upstream` в `manifest.json`
- [x] 1.4 Расширить `tools/validate-translation.mjs` и `tools/validate-translation.test.mjs` проверкой идентификаторов скиллов v2 (`/openspec*`, `$openspec*`, `/skill:openspec*`)

## 2. Перевод слоя `templates` (15 изменённых + 3 новых)

- [x] 2.1 Перевести новые шаблоны `router.ts`, `project-config.ts`, `create-checkpoint.ts`
- [x] 2.2 Перевести изменённые файлы `skill-templates.ts`, `types.ts` и первую группу workflow (`apply-change.ts`, `archive-change.ts`, `bulk-archive-change.ts`, `continue-change.ts`, `explore.ts`, `ff-change.ts`)
- [x] 2.3 Перевести вторую группу workflow (`new-change.ts`, `onboard.ts`, `project-root.ts`, `propose.ts`, `store-selection.ts`, `update-change.ts`, `verify-change.ts`)

## 3. Перевод слоя `docs-lab` (23 изменённых + 6 новых) и `meta` (2 файла)

- [x] 3.1 Перевести новые страницы `docs-lab` (`customize/lifecycle-actions.md`, `customize/presets.md`, `guides/presets.md`, `help/upgrade-to-2.md`, `help/upgrade-to-2-1.md`, `community/index.md`)
- [x] 3.2 Перевести изменённые страницы `docs-lab/start/*`, `docs-lab/customize/*`, `docs-lab/multi-repo/*`, `docs-lab/help/*`, корневые `docs-lab/*.md`
- [x] 3.3 Перевести изменённые страницы `docs-lab/reference/**`
- [x] 3.4 Перевести `ru/meta/README.md` и `ru/meta/install.md`

## 4. Обновление манифеста и проверки

- [x] 4.1 Обновить `base_blob_sha` и статусы в `manifest.json` для всех переведённых файлов
- [x] 4.2 Прогнать `npm run validate:ru`, `npm run lint:glossary`, `npm run drift:check` и `node tools/build-ru.mjs --skip-generate`
