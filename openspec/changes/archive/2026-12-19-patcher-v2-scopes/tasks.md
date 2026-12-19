# Задачи: Патчер v2 с поддержкой областей, симлинков и отпечатков (C3)

- [x] 1.1 Перестроить `tools/apply/index.mjs`: области (`auto|global|project|all`), `homeDir`, точный матч `meta.skills`, многофайловые скиллы (`references/`), дедупликация симлинков (`lstat`/`realpath`), `openspec-ui`, развязка `openspec/schemas` и `config.yaml` (включая `preset:` и `skillsScope:`), `~/.openspec-ru/state.json`, `inspectSkillEdits`, блокировка мажорного несовпадения, детектор legacy v1
- [x] 1.2 Обновить `tools/apply/cli.mjs`: флаги `--scope`, `--allow-version-mismatch`, `--home`, безопасный `update` с проверкой отпечатков, `init` в v2-режиме, обновлённая справка `formatHelp`
- [x] 1.3 Обновить и расширить `tools/apply/apply.test.mjs`: тесты на global/project/all/auto, роутер `openspec` + `references/`, симлинки + идемпотентность, проект только с `config.yaml` (global skills), `preset:` в `config.yaml`, `inspectSkillEdits` и защита ручных правок при `update`, мажорное несовпадение и `--allow-version-mismatch`, предупреждение о legacy `/opsx:*` и `.amazonq`
- [x] 1.4 Прогнать `node --test tools/apply/apply.test.mjs` и проверить `openspec-ru apply --dry-run` на реальном окружении
