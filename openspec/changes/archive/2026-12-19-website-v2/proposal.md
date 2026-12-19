# Предложение: Адаптация сборки русского сайта под OpenSpec v2.4.1 (C4)

## Зачем

В OpenSpec v2.4.1 на сайте появились две новые секции (`Upgrading`, `Community`) и SVG-диаграммы (`docs-lab/diagrams/*.svg`), которые `website/scripts/sync-docs.mjs` копирует из `docs-lab/diagrams/` в `public/docs/diagrams/`. Текущая сборка `tools/build-website-ru.mjs` копирует в `docs-lab/` только переведённые `.md` из `ru/docs-lab/`, поэтому SVG-диаграммы потеряются, а в `website-ru-patches/docs.sync.config.mjs` нет русских лейблов для `Upgrading` и `Community`. Кроме того, собственные страницы сайта в `website-ru-content/ru/**` ссылаются на устаревшие `1.16.0` и `/opsx:*`.

## Что меняется

- В `tools/build-website-ru.mjs` перед наложением `ru/docs-lab/` из апстрима копируются не-`.md` файлы `docs-lab/**` (включая `docs-lab/diagrams/*.svg`), при этом `.md` из апстрима не копируются (сохраняется падение сборки при пропущенном переводе).
- В `website-ru-patches/docs.sync.config.mjs` добавляются русские лейблы для `Upgrading` («Обновление») и `Community` («Сообщество»), а также явная ошибка при появлении непереведённого лейбла апстрима.
- Обновляются собственные страницы `website-ru-content/ru/**` под OpenSpec `2.4.1` (Node `22.20.0+`, глобальные и проектные скиллы, `/openspec` и `/openspec-ui`, без `/opsx:*`, обновлённый порядок `openspec-ru update`).
- Обновляются тесты `tools/build-website-ru.test.mjs` и прогоняется полная сборка `npm run build:website:ru`.

## Возможности

### Изменяемые возможности
- `website-ru-build`: копирование не-`.md` ассетов (SVG-диаграмм) из `docs-lab/` апстрима, строгая проверка переводов всех секций сайдбара (включая `Upgrading` и `Community`), обновление контента `/docs/ru` и `/docs/ru/install` под v2.4.1.

## Влияние

- Файлы: `tools/build-website-ru.mjs`, `tools/build-website-ru.test.mjs`, `website-ru-patches/docs.sync.config.mjs`, `website-ru-content/ru/**`.
