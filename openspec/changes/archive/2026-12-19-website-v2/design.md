# Дизайн: Адаптация сборки русского сайта под OpenSpec v2.4.1 (C4)

## Контекст

В `website/docs.sync.config.mjs` апстрима `v2.4.1` добавлены секции `Upgrading` и `Community`, а `website/scripts/sync-docs.mjs` копирует диаграммы из `../docs-lab/diagrams/*.{png,svg}` в `public/docs/diagrams/`.

## Решения

1. **Копирование не-`.md` ассетов из апстрима в `buildTree`:**
   - Перед наложением `ru/docs-lab` копировать из `<upstreamRoot>/docs-lab` в `<workDir>/docs-lab` только файлы, чьё имя не оканчивается на `.md` (фильтр `src => statSync(src).isDirectory() || !src.endsWith('.md')`).
   - `.md`-файлы из апстрима НЕ копируются: если апстрим добавит новую страницу без перевода в `ru/docs-lab/`, сборка по-прежнему упадёт с понятной ошибкой.
2. **Строгий словарь `RU_LABELS` в `website-ru-patches/docs.sync.config.mjs`:**
   - Добавить `Upgrading: 'Обновление'` и `Community: 'Сообщество'`.
   - При маппинге `upstreamSections` бросать `Error`, если `!(section.label in RU_LABELS)` — гарантирует отсутствие непереведённых секций сайдбара.
3. **Обновление `website-ru-content/ru/**`:**
   - Актуализировать версии `1.16.0` → `2.4.1` (`2.4.x`), Node `22.20.0+`, убрать `/opsx:*`, описать глобальные скиллы (`--scope global|project`), роутер `/openspec`, `/openspec-ui` и безопасный `openspec-ru update`.
