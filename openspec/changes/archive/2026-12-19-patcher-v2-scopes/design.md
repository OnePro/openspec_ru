# Дизайн: Патчер v2 с поддержкой областей, симлинков и отпечатков (C3)

## Контекст

`dist-ru/` теперь содержит канонические v2-скиллы (`dist-ru/skills/<skill>/**`), схемы (`dist-ru/schemas/spec-driven/**`) и `dist-ru/bundle-meta.json` (`bundleFormat: 2`) с `skills`, `skillFiles`, `fingerprints: { en, ru }`, `tools`, `retiredTools`.

## Решения

1. **Модель областей (`--scope auto|global|project|all`):**
   - `resolveScope(scope, projectDir)`:
     - `global`: только глобальные корни скиллов (`~/.agents/skills` + все уникальные `globalSkillsDir` из `bundle-meta.tools` с заменой `~` на `homeDir`). Проверка `.git` НЕ требуется.
     - `project`: только проектные корни скиллов (`<project>/.agents/skills` + уникальные `projectSkillsDir` из `bundle-meta.tools`) + проектные `openspec/schemas` и `openspec/config.yaml`. Требуется `.git`.
     - `all`: и глобальные, и проектные корни + проектные `openspec/schemas` и `openspec/config.yaml` (требуется `.git` для проектной части).
     - `auto` (по умолчанию): читает `skillsScope` из `<project>/openspec/config.yaml` (если есть):
       - если `skillsScope: project` → проектные скиллы + проектные схемы/`config.yaml`;
       - иначе → глобальные скиллы + (если в проекте найдены проектные скиллы, то и их) + (если есть `<project>/openspec/config.yaml`, то проектные схемы и `config.yaml`).
       - проверка `.git`: требуется, если применяется проектная часть (существует `<project>/openspec/config.yaml` или проектные скиллы), и НЕ блокирует чисто глобальное применение, когда `openspec/` в `cwd` нет.
2. **Дедупликация симлинков и многофайловые скиллы:**
   - При сканировании каждого корня скиллов `<skillsRoot>` ищем только каталоги с именем, входящим в `meta.skills`.
   - Для каждого файла `relFile` из `meta.skillFiles[skillName]`:
     - проверяем `existsSync(skillDir)`; если `lstatSync(skillDir).isSymbolicLink()`, вычисляем `realpathSync(skillDir)` и работаем с файлом внутри реального каталога (никогда не заменяя сам симлинк);
     - ключом дедупликации служит `realpathSync` существующего файла (или `join(realpathSync(skillDir), relFile)` для нового файла `references/*.md`);
     - если `realFilePath` уже обработан в этом запуске — пропускаем!
     - для агента `eve` (если путь относится к `.eve/skills` / `~/.eve/skills` и не является симлинком на `.agents/skills`) удаляем поле `allowed-tools` из frontmatter, как в апстриме (`projectSkillText`).
3. **Установка `openspec-ui`:**
   - Устанавливается в каждый активный корень, где уже обнаружен хотя бы один встроенный OpenSpec-скилл (приоритетно в `<home>/.agents/skills/openspec-ui` для global и `<project>/.agents/skills/openspec-ui` для project; если OpenSpec-скиллы найдены только в собственном каталоге инструмента вроде `.claude/skills`, то туда).
   - Симлинки для `openspec-ui` патчер сам не создаёт.
4. **Безопасное обновление `openspec/config.yaml` и `openspec/schemas`:**
   - Проверка `openspec/config.yaml` (и `openspec/config.yml`) выполняется через `parseYaml` из `tools/lib/yaml.mjs` (для чтения `skillsScope`, `preset`, `context`), а вставка `context:` сохраняет комментарии и форматирование исходного файла (вставляя блок `context: |` после первой строки `schema:`/`preset:` или в конец файла, только если `context` ещё не содержит `Russian` / `Русский`).
   - Если в `config.yaml` задан `preset:` и локального каталога `openspec/schemas/spec-driven` нет, патчер НЕ создаёт локальные схемы (чтобы не конфликтовать с пресетом).
5. **Отпечатки и `openspec-ru update`:**
   - Хелпер `inspectSkillEdits({ targetDir, scope, bundleDir, homeDir })` обходит все существующие файлы встроенных скиллов в целевой области, считает `sha256(normalizeLf(content))` и сверяет с `meta.fingerprints.en[key]`, `meta.fingerprints.ru[key]` и историей в `~/.openspec-ru/state.json`.
   - Возвращает `{ clean: boolean, modifiedFiles: string[] }`.
   - В `cli.mjs` для `update`: если `!force` и `!clean`, выводит список `modifiedFiles` и завершает работу с кодом `1` до запуска `openspec update`. Если `clean || force`, передаёт `--force` в `openspec update`, затем подтягивает свежий runtime (если не offline) и запускает `applyRuPatch`.
   - Состояние RU-патча пишется в `join(homeDir, '.openspec-ru', 'state.json')` (при `!dryRun`). `.skill-lock.json` не читается на запись и не модифицируется.
6. **Legacy v1 и мажорная несовместимость:**
   - `checkMajorVersionMismatch(installedVersion, expectedVersion)`: сравнивает мажорные версии; если `installedMajor !== expectedMajor` и `!allowVersionMismatch` → `ok: false, exitCode: 1` с понятным сообщением и ссылкой на `npx github:OnePro/openspec_ru#v1.16.0`.
   - `detectLegacyV1Artifacts(projectDir, meta)`: ищет файлы команд `opsx` (`.claude/commands/opsx/*`, `.cursor/commands/opsx-*`, `.github/prompts/opsx-*`, `.gemini/commands/opsx/*` и т.д.) и каталоги `retiredTools` (`.amazonq/`), добавляет предупреждения в отчёт, не изменяя файлы.

## Риски

- **Тесты на Windows/macOS с `/tmp` -> `/private/tmp`:** `realpathSync` на macOS разворачивает `/var/folders/...` в `/private/var/folders/...`; использовать `realpathSync` последовательно для всех ключей `Set`, чтобы дедупликация всегда срабатывала одинаково.
- **Проекты с `openspec-ru init --scope project`:** `cli.mjs` для `init` должен прокидывать все аргументы в `openspec init`, а затем вызывать `applyRuPatch(targetDir, { scope: 'auto' })` — поскольку `openspec init --scope project` пишет `skillsScope: project` в `openspec/config.yaml`, `auto` сам выберет проектный режим!
