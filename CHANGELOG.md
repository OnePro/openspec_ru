# Журнал изменений

Все заметные изменения `openspec_ru` фиксируются в этом файле.

## Схема версионирования

Версия имеет вид `MAJOR.MINOR.PATCH`:

- `MAJOR.MINOR` всегда совпадает с базовой версией оригинального OpenSpec (`Fission-AI/OpenSpec`, сейчас `2.4`, тег `v2.4.2` в `upstream.json`).
- `PATCH` (`2.4.0`, `2.4.1`, … `2.4.9`) отражает собственные релизы `openspec_ru` внутри этой версии апстрима: перевод, патчер, веб-панель, инструменты.

Когда апстрим выпускает новую минорную версию (например, `2.4.0`), `openspec_ru` переходит на новую `MAJOR.MINOR` и начинает `PATCH` с нуля.

## Обязательные рубрики

Каждый релиз описывается в секции `## [X.Y.Z] — YYYY-MM-DD` и сразу после неё строкой `> Базовая версия апстрима: Fission-AI/OpenSpec @ <тег> (<коммит>)`. Изменения группируются по рубрикам, пустые рубрики опускаются:

- `### Добавлено` — новые возможности и переведённые материалы;
- `### Изменено` — изменения существующего поведения и текстов;
- `### Исправлено` — исправления ошибок;
- `### Синхронизация с апстримом` — что изменилось при обновлении пина на новый тег или коммит апстрима.

## [2.4.2] — 2026-12-25

> Базовая версия апстрима: Fission-AI/OpenSpec @ v2.4.2 (4f28a56a994ddbcdd647c1639036ab8c8b6d62a6)

### Синхронизация с апстримом

- Привязка `upstream.json` обновлена с `v2.4.1` до `v2.4.2` (`4f28a56a994ddbcdd647c1639036ab8c8b6d62a6`).
- Переведён сокращённый навык `openspec-explore`: инструкции по созданию изменения и восстановлению проекта вынесены в `references/create-change.md` и `references/project-recovery.md`.
- В список пользовательских схем сообщества добавлена схема `ks-gated`; установочные ссылки и версии бандла обновлены до `2.4.2`.

## [2.4.1] — 2026-12-19

> Базовая версия апстрима: Fission-AI/OpenSpec @ v2.4.1 (288182470c89874d098609396b98ce129ff4d4ab)

### Синхронизация с апстримом

- Привязка `upstream.json` обновлена с `v1.16.0` до `v2.4.1` (`288182470c89874d098609396b98ce129ff4d4ab`, 9 релизов апстрима: переход на `.agents/skills/` и удаление `/opsx:*`, глобальные скиллы, роутер `/openspec` с `references/`, lifecycle actions, presets, выделенные checkouts хранилищ).
- Переведены 9 новых файлов (`router.ts`, `project-config.ts`, `create-checkpoint.ts`, `docs-lab/customize/{lifecycle-actions,presets}.md`, `docs-lab/guides/presets.md`, `docs-lab/help/{upgrade-to-2,upgrade-to-2-1}.md`, `docs-lab/community/index.md`) и перенесены дельты в 40 изменённых файлов; удалён `optional-workflow.ts`. Все 93 записи `manifest.json` прошли валидацию (`validate:ru`, `lint:glossary`, `drift:check`).

### Добавлено

- Поддержка модели OpenSpec v2 в патчере `tools/apply/`: глобальные и проектные области (`--scope auto|global|project|all`), многофайловый роутер `openspec` (`references/*.md`), дедупликация симлинков через `lstat`/`realpath`, работа на проектах с глобальными скиллами и `preset:` в `openspec/config.yaml`.
- Безопасный `openspec-ru update`: сверка SHA-256 установленных скиллов с отпечатками EN/RU из `bundle-meta.json` и `~/.openspec-ru/state.json` (без изменения `.skill-lock.json`), защита ручных правок пользователя.
- Копирование не-`.md` ассетов (`docs-lab/diagrams/*.svg`) и переводы новых секций (`Обновление`, `Сообщество`) в сборке русского сайта `build-website-ru.mjs`.
- Валидатор `validate-translation.mjs` теперь проверяет сохранность идентификаторов скиллов v2 (`/openspec`, `/openspec-*`, `$openspec*`, `/skill:openspec*`).

### Изменено

- Канонический бандл `dist-ru/` (`bundleFormat: 2`): удалены `dist-ru/commands/` и `dist-ru/tool-skills/`; `openspec-ui` поставляется только как скилл без `/opsx:ui`; в `dist-ru/bundle-meta.json` сохраняются EN/RU-отпечатки и реестр инструментов из апстрима.
- Расхождение мажорной версии CLI `openspec` и бандла теперь блокирует применение без флага `--allow-version-mismatch`; при наличии legacy-файлов v1 (`/opsx:*`, `.amazonq/`) выводится предупреждение с инструкцией миграции.

## [1.16.0] — 2026-11-01

> Базовая версия апстрима: Fission-AI/OpenSpec @ v1.16.0 (27c0515724decc633818c735ee596481eec78a8b)

### Синхронизация с апстримом

- Привязка `upstream.json` обновлена до `v1.16.0` (`27c0515724decc633818c735ee596481eec78a8b`).
- Перенесены дельты `v1.16.0`: `docs-lab/start/installation.md` (установщик `openspec.dev/cli/install.*`, архивы `.tar.gz`/`.zip`, Node.js `22.12.0+` для npm), `docs-lab/reference/cli.md`, `docs-lab/multi-repo/stores.md` (подсказка хранилища по имени remote `origin`), `docs-lab/reference/configuration/config-yaml.md`, `docs-lab/reference/schemas/spec-driven/index.md`, `schemas/spec-driven/schema.yaml` (проверка шагов `WHEN/GIVEN` и `THEN` в сценариях), `website/app/layout.tsx`, `website/lib/layout.shared.tsx` и `README.md`.
- Переведён `install.md` (`ru/meta/install.md`), все 85 записей `manifest.json` прошли ревью (`reviewed`).
- Пересобраны бандл `dist-ru/` и статический сайт `dist-website/` на базе `v1.16.0`.

## [1.15.1] — 2026-11-01

> Базовая версия апстрима: Fission-AI/OpenSpec @ v1.15.0 (8e0288df12d401b0e183e2f47254d22528d1dffb)

### Добавлено

- Русский сайт документации: сборка `npm run build:website:ru` (пин апстрима + оверлеи + Next.js), публикация на https://openspec-ru.pages.dev.
- Перевод контента сайта `docs-lab` (42 файла) и UI-строк сайта (17 файлов), все файлы прошли advisor-ревью (статус `reviewed`).
- Секция «OpenSpec RU» на сайте: обзор, точная последовательность установки (4 шага, пин `#v1.15.0`), шаблоны `spec-driven`, маяк Cloudflare Web Analytics.
- Инструменты пайплайна: `review-translation.mjs` (advisor-ревью), `gate-website-ru.mjs` (синтаксический гейт), `build-website-ru.mjs` (сборка сайта), `kimi-token.mjs` (токен Kimi Coding).

### Изменено

- Валидатор переводов: fence-aware маскировка (вложенные и отступные код-фенсы) в `validate-translation.mjs` и глоссарий-линте.
- Глоссарий: +20 терминов (prompt → промпт, команды `openspec *`, имена продуктов).
- README: команды с пином `#v1.15.0`, npm-пин `@1.15`, ссылка на сайт.

## [1.15.0] — 2026-10-29

> Базовая версия апстрима: Fission-AI/OpenSpec @ v1.15.0 (8e0288df12d401b0e183e2f47254d22528c1dffb)

### Добавлено

- Команды `init`, `update` и `apply` для 44 инструментов ИИ-разработки: установка и обновление русских skills и slash-команд.
- Перевод 19 шаблонов артефактов и 5 схем (`spec-driven` и связанные) на русский язык, включая `config.yaml` с языковым контекстом.
- Веб-панель изменений и спецификаций: команды `start web` и `stop web`, обновление в реальном времени через SSE, скилл и команда `openspec-ui`.
- Трекинг дрейфа перевода относительно апстрима (`drift:check`, `drift:diff`) и отметка проверенных переводов (`mark-translated`).
- LLM-пайплайн перевода (`translate`) и валидатор переводов (`validate:ru`, `lint:glossary`) с глоссарием и руководством по стилю.
- Сборка бандла `dist-ru/` с метаданными `bundle-meta.json` и проверкой совместимости версий OpenSpec CLI по `MAJOR.MINOR`.

## Правила ведения CHANGELOG.md

- Запись добавляется в том же PR, что и изменение, которое она описывает. Если изменений для релиза нет, записи не создаются.
- Заголовок релиза: `## [X.Y.Z] — YYYY-MM-DD`, где `X.Y.Z` совпадает с полем `version` в `package.json`, а дата — дата выпуска.
- Сразу под заголовком указывается базовый тег и коммит апстрима в формате `> Базовая версия апстрима: Fission-AI/OpenSpec @ <тег> (<коммит>)`.
- Новые записи добавляются наверху журнала, выше более старых релизов.
