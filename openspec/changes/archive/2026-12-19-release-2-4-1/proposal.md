# Предложение: Подготовка релиза openspec-ru 2.4.1 (C5)

## Зачем

После завершения синхронизации переводов (C1), перестройки бандла v2 (C2), патчера v2 с областями и отпечатками (C3) и обновления сайта (C4) необходимо поднять версии пакетов до `2.4.1`, пересобрать `dist-ru/` с `bundleVersion: "v2.4.1"`, обновить `CHANGELOG.md` и `README.md`, а также привести тесты и проверки релиза в полностью зелёное состояние.

## Что меняется

- Поднимается версия `2.4.1` в `package.json`, `package-lock.json` и `tools/apply/package.json` (с обновлением описания `tools/apply/package.json` под v2).
- Обновляется `CHANGELOG.md` секцией `## [2.4.1] — 2026-12-19` с полной сводкой синхронизации `v1.16.0 → v2.4.1` и перехода на модель v2.
- Обновляется `README.md` под OpenSpec `v2.4.1` (глобальные и проектные скиллы, `--scope`, роутер `/openspec`, `/openspec-ui`, безопасный `openspec-ru update`, ссылка на `#v1.16.0` для v1, структура `dist-ru/` без `commands/`).
- Пересобирается `dist-ru/` (`npm run build:ru`) и сайт (`npm run build:website:ru`), чтобы `bundleVersion` стал `"v2.4.1"`.
- Исправляется жёсткая привязка к имени каталога и версии `v1.16.0` в `tools/web/scanner.test.mjs`, чтобы `npm test` стабильно проходил в любом worktree и после подъёма версии.
- Обновляется требование в `release-versioning`: расхождение мажорной версии CLI и бандла блокирует применение патчера без `--allow-version-mismatch`.

## Возможности

### Изменяемые возможности
- `release-versioning`: уточнение правила совместимости версий (расхождение мажорной версии — ошибка с кодом `1` без `--allow-version-mismatch`, расхождение минорной в пределах одной мажорной — предупреждение).

## Влияние

- Файлы: `package.json`, `package-lock.json`, `tools/apply/package.json`, `CHANGELOG.md`, `README.md`, `dist-ru/bundle-meta.json`, `tools/web/scanner.test.mjs`.
