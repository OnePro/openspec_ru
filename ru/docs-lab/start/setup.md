# Настройка проекта

> Добавьте OpenSpec в проект: запустите init, посмотрите на созданные файлы и настройте их.

## Выберите, где будет храниться OpenSpec

- **В вашем репозитории (по умолчанию)**: спецификации и изменения находятся рядом с кодом, который они описывают, и версионируются вместе с ним. Остальная часть страницы посвящена этому варианту.
- **В хранилище**: отдельный репозиторий для планирования, общий для использующих его репозиториев — подходит для мультирепозиторных проектов или для полного вынесения планирования за пределы репозитория с кодом. В разделе [Хранилища (бета)](../multi-repo/stores.md) описано, в каких случаях это оправдано и как всё настроить.

## Инициализируйте проект

После установки CLI ([Установка](installation.md)) запустите init в корне вашего проекта. В терминале выполните:

```bash
cd <your-project>
openspec init
```

Если появится запрос, выберите используемые вами инструменты для кодинга. OpenSpec установит нужные им навыки (skills).

**Критическое изменение для скриптов настройки.** В версии 2.0 команда `openspec init --tools claude` записывала файлы навыков в новый репозиторий. Теперь по умолчанию она устанавливает их на компьютер. Если ваш скрипт коммитит навыки для коллег или CI, используйте `openspec init --scope project --tools claude`.

Навыки на этом компьютере (вариант по умолчанию):

```
OpenSpec Setup Complete

Created: Claude Code
7 skills in ~/.agents/skills/ for every project on this machine
Config: openspec/config.yaml (schema: spec-driven)
```

Чтобы хранить навыки в репозитории, запустите `openspec init --scope project`. Пример для Claude Code:

```
OpenSpec Setup Complete

Created: Claude Code
7 skills in .agents/skills/ (also in .claude/skills/)
Config: openspec/config.yaml (schema: spec-driven)
```

Если ваш инструмент работает в IDE, перезапустите её, чтобы она подхватила новые навыки.

Повторный запуск init безопасен:

- Если навыки находятся в проекте, для уже настроенных инструментов вместо `Created` будет выведено `Refreshed`.
- Повторный запуск init с выбором нового инструмента добавит этот инструмент.
- Флаг `--tools` позволяет пропустить интерактивный выбор ([Справочник по CLI](../reference/cli.md)).

### Миграция существующего файла `project.md`

Команда init не копирует устаревший файл `openspec/project.md` в `config.yaml`. Она сохраняет файл и выводит запрос для миграции с помощью ИИ.

Отправьте в чат с ИИ:

```
Review openspec/project.md and migrate its useful content to openspec/config.yaml.
Keep context concise: include only project-wide facts needed during artifact creation, apply, and archive.
Move artifact-specific guidance into rules for the matching artifacts.
Move guidance for apply or archive into the matching operations entry.
Leave out generic, outdated, or verbose material. Do not delete project.md.
```

Проверьте `config.yaml`, а затем удалите `project.md`, когда будете готовы.

## Что устанавливает init

В каждом проекте есть папка `openspec/` в корне репозитория. Куда попадут навыки, зависит от сделанного вами выбора:

| | На этом компьютере | В этом проекте |
|---|---|---|
| Навыки | `~/.agents/skills/` в вашей домашней папке | `.agents/skills/` в проекте |
| Ссылки для инструментов, читающих собственную папку | например, `~/.claude/skills/` | например, `.claude/skills/` |
| Что коммитить | `openspec/` | `openspec/`, навыки и записи инструментов |

Остальная часть раздела описывает установку в проект. Установка для всего компьютера описана в разделе [Установка навыков один раз для всех проектов](#install-the-skills-once-for-every-project).

Init также удаляет файлы команд, созданные прежними версиями, но сохраняет те, которые вы изменили. В проекте, настроенном до версии 1.0, есть и более старые остатки: папки вроде `.claude/commands/openspec/` и маркерные блоки OpenSpec в файлах вроде `CLAUDE.md` и `AGENTS.md`. Интерактивный init спрашивает разрешения перед их удалением. С флагом `--force`, с флагом `--tools` или в неинтерактивном запуске init удаляет их без вопросов, включая любые правки внутри этих блоков, поэтому заранее сохраните резервную копию.

### Папка `openspec/`

Здесь, в корне вашего проекта, хранятся все артефакты OpenSpec. Структура выглядит так:

```
openspec/
├── config.yaml     project settings and context for the AI
├── specs/          your specs (empty for now)
└── changes/        in-motion changes (empty for now)
    └── archive/    completed changes move here
```

Подробности о `config.yaml` приведены в разделе [Конфигурация проекта](../customize/project-config.md).

### Файлы процессов (навыки)

Это процессы OpenSpec — действия, которые вы будете выполнять во время работы. Вот как они выглядят в виде установленных навыков в общей папке `.agents/skills/`:

```
.agents/skills/
├── openspec/                      ask for anything; it picks the skill
├── openspec-explore/              think through an idea first
├── openspec-propose/              propose a change
├── openspec-apply-change/         implement a change's tasks
├── openspec-update-change/        revise a change's plan
├── openspec-sync-specs/           sync a change's spec updates into specs/
├── openspec-archive-change/       move a finished change to the archive
├── openspec-verify-change/        check the implementation matches the plan (not included by default)
└── openspec-bulk-archive-change/  archive several changes at once (not included by default)
```

Это набор по умолчанию и два дополнительных процесса, а также маршрутизатор `openspec`, который входит в каждый профиль. В разделе [Профили](../customize/profiles.md) перечислены все 12 процессов.

Каждый навык записывается один раз, здесь, сколько бы инструментов вы ни настроили. Инструмент, который не читает `.agents/skills/` (Claude Code, Kiro и другие), получает ссылку на каждый навык в собственной папке, например `.claude/skills/openspec-propose`. В проектах на Windows используются копии, которые Git может перенести в другой клон. Структура и список инструментов со ссылками приведены в разделе [Поддерживаемые инструменты](../reference/supported-tools.md#where-skills-go).

Каждый процесс — это **навык**: инструкции, которые ваш агент подхватывает, когда вы поручаете ему работу, или которые вы вызываете по имени (`/openspec-apply-change` в Claude Code, `$openspec-apply-change` в Codex). Написание для каждого инструмента показано в разделе [Поддерживаемые инструменты](../reference/supported-tools.md#support-matrix).

OpenSpec 1.x также записывал файл команды для каждого процесса (`/opsx:apply`). OpenSpec 2.0 устанавливает только навыки. Что меняется, описано в разделе [Переход на 2.0](../help/upgrade-to-2.md).

#### Изменение состава установки

Интерактивное меню позволяет изменить набор процессов ([Профили](../customize/profiles.md)). В терминале выполните:

```bash
openspec config profile
```

При положительном ответе на вопрос «Apply changes to this project now?» настройки сразу применяются. Другие проекты получат их при следующем запуске `openspec update`. Эта настройка является глобальной для всей машины.

#### В Claude Code не отображаются процессы

Claude Code загружает навыки OpenSpec из `.claude/skills/openspec-*`, которые ссылаются на `.agents/skills/openspec-*`. Если они отсутствуют, обновите проект. В терминале выполните:

```bash
openspec update
```

Перезапустите Claude Code, а затем введите `/openspec-propose` в чате. Если отсутствуют только некоторые процессы, [измените профиль](../customize/profiles.md#expanding-the-set-optional-workflows).

### Установка навыков один раз для всех проектов

Новые проекты используют навыки на вашем компьютере. Чтобы позже добавить инструмент, выполните:

```bash
openspec init --scope global --tools claude
```

Запустите `openspec update`, чтобы обновить навыки в соответствии с вашим [профилем процессов](../customize/profiles.md). Если вы откатите CLI на более раннюю версию, update установит инструкции этой версии.

#### Перенос существующего проекта на глобальные навыки

1. Сохраните свои правки во встроенных навыках и вынесите любой файл, добавленный внутрь папки встроенного навыка: update заменяет эти папки целиком. Командные рекомендации поместите в `rules` или `context` в `openspec/config.yaml`, а собственному навыку дайте своё имя.
2. Выполните `openspec init --scope global`, чтобы установить навыки на компьютер и удалить копии из репозитория.
3. Закоммитьте удаления и изменения конфигурации. После получения изменений коллеги запускают `openspec update` и следуют подсказкам.

Оставьте навыки в проекте для облачного агента GitHub Copilot: он читает закоммиченные файлы, но не может читать вашу домашнюю папку. CI-задачам, которые только запускают `openspec validate`, навыки не нужны. Для задач, которые их устанавливают, см. [OPENSPEC_SKILLS_SCOPE](../reference/configuration/environment-variables.md#openspec_skills_scope).

Настройка завершена. В разделе [Быстрый старт](quickstart.md) описано, как создать ваше первое изменение.
