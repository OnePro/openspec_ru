# Дизайн: Подготовка релиза openspec-ru 2.4.1 (C5)

## Контекст

`tools/release-check.mjs` проверяет согласованность версий в `package.json`, `tools/apply/package.json`, `dist-ru/bundle-meta.json`, `upstream.json`, наличие секции `## [X.Y.Z]` в `CHANGELOG.md` и разделов в `CONTRIBUTING.md`.

## Решения

1. **Единая версия `2.4.1`:** выставить `"version": "2.4.1"` в `package.json`, `package-lock.json` и `tools/apply/package.json`, затем выполнить `npm run build:ru` для обновления `dist-ru/bundle-meta.json` (`bundleVersion: "v2.4.1"`).
2. **Актуализация `README.md` и `CHANGELOG.md`:** описать все ключевые изменения модели v2 (`v1.16.0 → v2.4.1`), глобальные и проектные скиллы, `--scope`, безопасный `openspec-ru update`, откат `openspec update --force` и замороженный тег `#v1.16.0` для пользователей OpenSpec 1.x.
3. **Устойчивый тест `tools/web/scanner.test.mjs`:** вместо хардкода `'openspec_ru'` и `'v1.16.0'` проверять `basename(REPO_ROOT)` и `readBundleMeta().bundleVersion`, чтобы `npm test` проходил в любом git worktree и при любом релизе.
