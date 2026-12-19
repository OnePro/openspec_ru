# Задачи: Адаптация сборки русского сайта под OpenSpec v2.4.1 (C4)

- [x] 1.1 Обновить `tools/build-website-ru.mjs`: копировать не-`.md` ассеты (SVG-диаграммы) из `<upstreamRoot>/docs-lab` перед наложением `ru/docs-lab`
- [x] 1.2 Обновить `website-ru-patches/docs.sync.config.mjs`: добавить `Upgrading` и `Community` в `RU_LABELS` и бросать ошибку на неизвестный лейбл секции апстрима
- [x] 1.3 Обновить `website-ru-content/ru/**` (`index.md`, `install.md`, `templates/*.md`) под OpenSpec `v2.4.1` (без `/opsx:*`, Node 22.20.0+, глобальные/проектные скиллы)
- [x] 1.4 Обновить `tools/build-website-ru.test.mjs` (тест на копирование SVG без `.md` и тест на новые секции + неизвестный лейбл)
- [x] 1.5 Прогнать `node --test tools/build-website-ru.test.mjs` и `npm run build:website:ru`, проверить наличие `dist-website/docs/diagrams/*.svg`
