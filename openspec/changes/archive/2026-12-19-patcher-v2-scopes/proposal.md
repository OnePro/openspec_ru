# Предложение: Патчер v2 с поддержкой глобальных и проектных областей, симлинков и отпечатков (C3)

## Зачем

OpenSpec v2.0–v2.4 полностью изменил доставку скиллов:
- slash-команды `/opsx:*` удалены, скиллы устанавливаются глобально (`~/.agents/skills/` + глобальные каталоги агентов) или проектно (`.agents/skills/` + относительные симлинки из `.claude/skills/`, `.cursor/skills/` и др.);
- добавлен роутер `openspec` (без префикса `openspec-`) с вложенным каталогом `references/*.md`;
- `openspec update` в v2.4.1 сверяет SHA-256 отпечатки и останавливается (или запрашивает подтверждение), если глобальные скиллы изменены (включая перевод на русский);
- в глобальном режиме в проекте нет каталогов скиллов, но есть `openspec/config.yaml` (возможно, с `skillsScope:` или `preset:`).

Текущий `tools/apply/index.mjs` и `tools/apply/cli.mjs` пропускают роутер `openspec`, ломают идемпотентность на симлинках, не видят глобальные скиллы, падают на глобальных проектах с кодом 1 и не учитывают проверку отпечатков в `openspec update`.

## Что меняется

- Перестраивается `tools/apply/index.mjs` под модель v2:
  - поддержка областей `--scope auto|global|project|all` и опции `homeDir` (`--home`);
  - точное сопоставление имён скиллов по `bundle-meta.skills` (включая роутер `openspec` и `openspec-ui`) и синхронизация всех файлов многофайловых скиллов (`SKILL.md` + `references/*.md`) без удаления пользовательских файлов;
  - дедупликация симлинков через `lstatSync` + `realpathSync` (запись каждого реального файла ровно один раз, симлинки не перезаписываются обычными файлами);
  - развязка `openspec/schemas/spec-driven` и языкового `context:` в `openspec/config.yaml` от наличия проектных скиллов; при наличии `preset:` в `openspec/config.yaml` проектные схемы не перезаписываются без уже существующего `openspec/schemas/spec-driven`;
  - проверка `.git` обязательна только для проектной области (`--scope global` работает и вне репозитория);
  - расхождение мажорной версии CLI `openspec` и бандла становится ошибкой (обход `--allow-version-mismatch`);
  - детектор legacy-артефактов v1 (`/opsx:*`, `.amazonq/`) выводит предупреждение с инструкцией миграции без удаления файлов;
  - собственное состояние RU-установок пишется в `~/.openspec-ru/state.json` (`.skill-lock.json` пакета `skills` не затрагивается).
- Перестраивается `tools/apply/cli.mjs`:
  - поддержка `--scope`, `--allow-version-mismatch`, `--home`;
  - безопасный `openspec-ru update`: перед вызовом `openspec update` сверяет `sha256` установленных скиллов с `fingerprints.en`, `fingerprints.ru` и `~/.openspec-ru/state.json`; если все файлы чистые — передаёт `--force` автоматически и затем накатывает RU; если обнаружены пользовательские правки — прерывается со списком файлов (обход `openspec-ru update --force`);
  - `openspec-ru init` применяет RU-патч в режиме `auto` (поддерживая как глобальную установку по умолчанию в v2, так и `--scope project`).
- Полностью обновляются и расширяются тесты в `tools/apply/apply.test.mjs`.

## Возможности

### Изменяемые возможности
- `project-patcher`: глобальные и проектные области (`--scope`), симлинки, многофайловые скиллы (`openspec` + `references/`), `openspec/config.yaml` с `skillsScope`/`preset`, безопасный `openspec-ru update` по отпечаткам, блокировка мажорного несовпадения и предупреждение о legacy v1.

## Влияние

- Файлы: `tools/apply/index.mjs`, `tools/apply/cli.mjs`, `tools/apply/apply.test.mjs`, `openspec/specs/project-patcher/spec.md`.
