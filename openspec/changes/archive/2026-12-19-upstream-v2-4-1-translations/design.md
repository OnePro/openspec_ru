# Дизайн: Синхронизация переводов с OpenSpec v2.4.1 (C1)

## Контекст

`upstream.json` указывает на `v1.16.0`, тогда как актуальный релиз апстрима — `v2.4.1`. Между этими версиями изменились 40 из 85 отслеживаемых файлов, удалён `src/core/templates/workflows/optional-workflow.ts` и добавлены 9 переводимых файлов (`router.ts`, `project-config.ts`, `create-checkpoint.ts`, 6 страниц `docs-lab/`).

## Решения

1. **Единый коммит удаления `optional-workflow.ts`:** удалить запись из `manifest.json` и файл `ru/src/core/templates/workflows/optional-workflow.ts` вместе, чтобы `drift:check` не падал на «осиротевший» файл, а `build-ru` не подкладывал устаревший TS в дерево v2.4.1.
2. **Расширение `identifiers()` в `tools/validate-translation.mjs`:** выделять не только `/opsx:[a-z0-9-]+`, но и скиллы v2 (`(?<![A-Za-z0-9_/:$-])(\/openspec(?:-[a-z0-9-]+)?|\$openspec(?:-[a-z0-9-]+)?|\/skill:openspec(?:-[a-z0-9-]+)?)`), сравнивая их как отдельное множество, чтобы не путать с URL-путями вида `https://.../openspec` и не терять ссылки на роутер `/openspec` и скиллы.
3. **Использование локального клона `.cache/upstream`:** `tools/lib/github.mjs` читает дерево и блобы из `.cache/upstream`, поэтому `manifest:seed`, `drift:check` и `validate:ru` работают локально без ограничений GitHub API.
4. **Проверка сборки без генерации бандла:** на этапе C1 проверяется компиляция TS (`node tools/build-ru.mjs --skip-generate`), поскольку полный `renderTools()` зависит от изменений C2 (`ru-bundle-v2`).

## Риски

- **Случайное попадание `/opsx:` в переводы v2:** при переносе дельт в `ru/src/core/templates/workflows/**` важно полностью обновить шаблоны под тексты v2.4.1. Контролируется валидатором `validate:ru` (множества идентификаторов должны совпасть с EN).
- **Новые термины v2 (preset, lifecycle action, skillsScope):** сверить их употребление с `glossary.md` до прогона `lint:glossary`.
