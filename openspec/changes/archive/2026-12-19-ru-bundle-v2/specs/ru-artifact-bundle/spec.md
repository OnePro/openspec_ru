# Дельта спецификации

## MODIFIED Requirements

### Requirement: Полный перевод слоя templates и schemas

Все записи манифеста зон `templates` и `schemas` SHALL иметь RU-файлы, прошедшие детерминированную валидацию, и статус не ниже `machine`. Манифест MUST покрывать все файлы `schemas/` и `src/core/templates/` апстрима на пинned-теге.

#### Scenario: Манифест покрывает schemas и templates v2

- **WHEN** выполнен повторный seed манифеста на теге `v2.4.1`
- **THEN** зоны `schemas` и `templates` содержат все актуальные файлы апстрима, включая `router.ts`, `project-config.ts`, `create-checkpoint.ts` и `spec-driven/schema.yaml`

#### Scenario: Все templates и schemas переведены и валидны

- **WHEN** запущен `validate:ru`
- **THEN** все файлы зон `templates` и `schemas` валидны и имеют статус `machine` или `reviewed`

### Requirement: Сборочный гейт русского overlay

Система SHALL гарантировать, что overlay `ru/**` на исходники апстрима пинned-версии собирается без ошибок (`pnpm build`) и штатный генератор `generate:skills` производит канонический набор русских скиллов в `dist-ru/skills/**` (включая многофайловый роутер `openspec` с `references/*.md` и собственный скилл `openspec-ui`). Каждый файл в `dist-ru/skills/**` MUST содержать кириллицу и MUST NOT содержать устаревшие вызовы `/opsx:` или `/opsx-`.

#### Scenario: Сборка RU-overlay успешна

- **WHEN** запущен `npm run build:ru`
- **THEN** сборка апстрима проходит, в `dist-ru/skills/` записаны все 13 встроенных скиллов (включая `openspec/references/*.md`) и `openspec-ui/SKILL.md`, а каталоги `dist-ru/commands/` и `dist-ru/tool-skills/` отсутствуют

#### Scenario: Устаревшая ссылка /opsx блокирует сборку

- **WHEN** в любой сгенерированный файл `dist-ru/skills/**` попадает `/opsx:` или `/opsx-`
- **THEN** `build-ru` завершается ошибкой с указанием проблемного файла

## ADDED Requirements

### Requirement: Метаданные бандла v2 (отпечатки и реестр инструментов)

Сборка `build-ru` SHALL записывать в `dist-ru/bundle-meta.json` (`bundleFormat: 2`) список скиллов и их файлов (`skills`, `skillFiles`), SHA-256 отпечатки нормализованных EN-файлов апстрима и RU-файлов бандла (`fingerprints.en`, `fingerprints.ru`), а также извлечённый из апстрима реестр инструментов (`tools` с `projectSkillsDir`, `globalSkillsDir`, `universal`) и список выведенных из поддержки инструментов (`retiredTools`).

#### Scenario: bundle-meta.json содержит отпечатки и инструменты апстрима

- **WHEN** завершена сборка `npm run build:ru`
- **THEN** `dist-ru/bundle-meta.json` имеет `bundleFormat: 2`, содержит отпечатки `en` и `ru` для каждого встроенного скилла (включая файлы `openspec/references/*.md`), таблицу инструментов из апстрима и `retiredTools` (включая `amazon-q`)

## REMOVED Requirements

### Requirement: Пререндер slash-команд для поддерживаемых инструментов
**Reason**: в OpenSpec 2.0 slash-команды `/opsx:*` удалены в пользу единых скиллов в `.agents/skills/` и глобальных каталогах.
**Migration**: вместо пререндера `dist-ru/commands/` и `dist-ru/tool-skills/` бандл поставляет канонические многофайловые скиллы в `dist-ru/skills/**` и реестр путей инструментов в `dist-ru/bundle-meta.json`.
