# CLI

> Терминальные команды `openspec`.

<!-- Installing, updating, and uninstalling the CLI itself live in installation.md. -->

## Команды

**Настройка**

| Команда | Описание |
|---|---|
| [`openspec init`](#openspec-init) | Инициализировать OpenSpec в проекте. |
| [`openspec update`](#openspec-update) | Обновить установленные файлы инструкций OpenSpec. |
| [`openspec config`](#openspec-config) | Просмотреть и изменить глобальную конфигурацию. |

**Изменения и спецификации**

| Команда | Описание |
|---|---|
| [`openspec list`](#openspec-list) | Вывести список изменений или спецификаций (с флагом `--specs`). |
| [`openspec show`](#openspec-show) | Вывести изменение или спецификацию в формате Markdown или JSON. |
| [`openspec view`](#openspec-view) | Одноэкранная панель обзора спецификаций и изменений. |
| [`openspec validate`](#openspec-validate) | Проверить изменения и спецификации на структурные ошибки. |
| [`openspec archive`](#openspec-archive) | Переместить завершённое изменение в архив и обновить основные спецификации. |

**Процессы и схемы**

Большинство этих команд запускает агент в ходе процесса.

| Команда | Описание |
|---|---|
| [`openspec new`](#openspec-new) | Создать новый каталог изменения. |
| [`openspec status`](#openspec-status) | Статус готовности артефактов для одного или всех активных изменений. |
| [`openspec instructions`](#openspec-instructions) | Инструкции для создания артефакта или изменения, применения изменений или архивации. |
| [`openspec lifecycle`](#openspec-lifecycle) | Вывести действия жизненного цикла, настроенные для каждого хука. |
| [`openspec templates`](#openspec-templates) | Разрешённые пути к шаблонам для артефактов схемы. |
| [`openspec schemas`](#openspec-schemas) | Вывести список доступных схем процессов. |
| [`openspec schema`](#openspec-schema) | Просмотреть, создать форк или создать схему (экспериментально). |
| [`openspec preset`](#openspec-preset) | Подключить пресеты к проекту. |

**Мультирепозитории (бета)**

| Команда | Описание |
|---|---|
| [`openspec store`](#openspec-store) | Создавать хранилища и управлять ими: автономными репозиториями OpenSpec, зарегистрированными на вашей машине. |
| [`openspec doctor`](#openspec-doctor) | Проверить целостность связей для разрешённого корня OpenSpec. |
| [`openspec context`](#openspec-context) | Вывести рабочий контекст для разрешённого корня OpenSpec. |
| [`openspec workset`](#openspec-workset) | Собирать, сохранять и открывать персональные рабочие представления. |

**Утилиты**

| Команда | Описание |
|---|---|
| [`openspec version`](#openspec-version) | Вывести установленную версию и опционально проверить наличие обновлений. |
| [`openspec install`](#openspec-install) | Установить автономную версию `openspec`, работающую без Node.js. |
| [`openspec feedback`](#openspec-feedback) | Отправить отзыв об OpenSpec. |
| [`openspec completion`](#openspec-completion) | Установить или сгенерировать автодополнение для командной оболочки. |

**Устаревшие**

| Команда | Описание |
|---|---|
| [`openspec change`](#openspec-change) | Именная форма команд show, list и validate для изменений. CLI выводит предупреждение и указывает на глагольные команды. |
| [`openspec spec`](#openspec-spec) | Именная форма команд show, list и validate для спецификаций с тем же предупреждением. |

Каждая команда принимает `-h, --help`. Команда `openspec` без аргументов также принимает:

- `-V, --version`: вывести версию CLI.
- `--no-color`: отключить цветной вывод.

## openspec init

Инициализирует OpenSpec в проекте.

```bash
openspec init                        # current directory, interactive tool picker
openspec init --tools claude,cursor  # set up specific tools, no prompts
openspec init --tools none           # openspec/ structure only, no tool files
```

Без флага `--tools` команда init в интерактивном терминале предлагает выбрать инструменты. Вне интерактивного режима она настраивает инструменты, обнаруженные в проекте. Если ничего не обнаружено, команда завершается с кодом 1 и выводит список допустимых идентификаторов, если только не установлены [глобальные навыки](../start/setup.md#install-the-skills-once-for-every-project): тогда проект использует их.

**Репозитории только с хранилищем**

Если `openspec/config.yaml` содержит строку `store:`, а в репозитории нет локальных спецификаций или изменений, запустите init из корня репозитория:

```bash
# install Claude Code integration files in the code repo
openspec init --scope project --tools claude
```

- **Файлы интеграции**: записываются в репозиторий с кодом.
- **`openspec/config.yaml`**: сохраняется байт-в-байт.
- **`openspec/specs/` и `openspec/changes/`**: не создаются в репозитории с кодом.

Запуск init из подкаталога завершается с кодом 1 и сообщает о необходимости запуска из корня репозитория. Флаг `--language` также приводит к завершению с кодом 1, поскольку настройка языка должна находиться в конфигурации внешнего хранилища. Запустите init в корне хранилища или отредактируйте ту конфигурацию напрямую.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `path` | Каталог проекта для инициализации. По умолчанию: текущий каталог. Создаётся, если отсутствует. |

**Опции**

| Флаг | Действие |
|---|---|
| `--tools <tools>` | Список [идентификаторов инструментов](supported-tools.md) через запятую, `all` или `none`. Пропускает промпты. Без `--force` init завершается с кодом 1, если иначе потерял бы правки глобальных навыков. |
| `--language <language>` | Добавить языковую инструкцию в новую конфигурацию проекта. Отклоняется, если строка `store:` репозитория указывает на внешнее хранилище. |
| `--force` | Очистить устаревшие файлы и отбросить затронутые правки глобальных навыков без запроса подтверждения. |
| `--profile <profile>` | Переопределить профиль глобальной конфигурации для этого запуска: `core` (стандартный набор процессов) или `custom` (процессы, сохранённые в глобальной конфигурации). |
| `--no-animation` | Показать статический экран приветствия вместо анимированного. |
| `--copilot-cloud`, `--no-copilot-cloud` | Записать или не записывать файлы, необходимые облачному агенту GitHub Copilot. Для них нужны навыки в проекте. См. [GitHub Copilot](supported-tools.md#github-copilot). |
| `--scope <scope>` | Установить навыки для этой машины (`global`) или зафиксировать их в репозитории (`project`). |

Существующие проекты со своими навыками сохраняют их, пока вы не укажете `--scope global`.

При переходе на глобальные навыки OpenSpec сначала устанавливает их, а затем удаляет копии в вашем проекте.

Для новых проектов OpenSpec выбирает место установки навыков в следующем порядке.

1. `--scope`
2. `OPENSPEC_SKILLS_SCOPE`
3. Настройка `skillsScope` на машине

По умолчанию навыки устанавливаются глобально, если только ваш инструмент не требует навыков в проекте или вы не включили облачный Copilot.

**Вывод**

Если навыки находятся в проекте (`--scope project`), OpenSpec записывает их один раз в `.agents/skills/`. Инструменты, которым они нужны, получают ссылки в собственном каталоге. В Windows используются копии.

```
▌ OpenSpec structure created
✔ Setup complete for Claude Code

OpenSpec Setup Complete

Created: Claude Code
7 skills in .agents/skills/ (also in .claude/skills/)
Config: openspec/config.yaml (schema: spec-driven)

Getting started:
  Start your first change: /openspec-propose "your idea"
```

Если навыки установлены на машине, строка сводки выглядит как `7 skills in ~/.agents/skills/ for every project on this machine`, а в проекте остаётся только `openspec/`.

Флаг `--tools none` создаёт только каталог `openspec/` и не настраивает ни один инструмент. В уже инициализированном проекте init перезаписывает установленные файлы на месте, а в сводке выводится `Refreshed: Claude Code` и `Config: openspec/config.yaml (exists)`.

**Коды возврата**

- `0`: настройка завершена.
- `1`: недопустимое значение `--tools`, `--profile` или `--scope` (либо `OPENSPEC_SKILLS_SCOPE`), неинтерактивный запуск без обнаруженных инструментов и без `--tools`, неудавшаяся глобальная установка или такая, которую не может использовать ни один из выбранных инструментов, либо некорректный вызов в режиме только с хранилищем.

## openspec update

Обновляет установленные файлы инструкций OpenSpec.

```bash
openspec update             # refresh tools whose files are older than the CLI
openspec update --force     # rewrite files even when they're current
openspec update --dry-run   # list what an update would change, and change nothing
```

**Какие навыки обновляются**

Команда update устанавливает навыки, соответствующие текущей версии CLI.

| Где установлены ваши навыки | Где запускать `openspec update` |
|---|---|
| В проекте | В этом проекте |
| Глобально | Вне проекта или в проекте, использующем глобальные навыки |

Обновление навыков проекта не меняет глобальные навыки, пока вы не решите перейти на них.

**Переход на глобальные навыки**

Эта команда [переводит существующий проект на глобальные навыки](../help/upgrade-to-2-1.md#switch-to-global), даже если вы уже сохранили настройку проекта.

```bash
openspec init --scope global
```

Если в проекте есть собственные навыки, а настройка не сохранена, `openspec update` в терминале тоже предлагает этот выбор. Нажмите Enter, чтобы оставить навыки в проекте. Автоматические обновления оставляют навыки на месте.

**Изменённые глобальные навыки**

OpenSpec запрашивает подтверждение перед заменой или удалением изменённых вами файлов глобальных навыков, а также файлов, которые не удаётся проверить.

Отказ оставляет без изменений и глобальные навыки, и навыки проекта. Флаг `--force` отбрасывает эти правки без запроса, в том числе в скриптах.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `path` | Каталог проекта для обновления. По умолчанию: текущий каталог. |

**Опции**

| Флаг | Действие |
|---|---|
| `--force` | Перезаписать навыки, даже если они актуальны. Отбрасывает затронутые глобальные правки без смены области. |
| `--dry-run` | Показать, что изменится, не записывая файлы и не задавая вопросов. Пропускает проверку обновлений CLI. |
| `--json` | Вывести результат пробного запуска в формате JSON. Требует `--dry-run`. |

Установите `OPENSPEC_NO_UPDATE_CHECK=1`, чтобы пропустить предложение обновить CLI.

**Предпросмотр обновления**

Показывает, какие файлы OpenSpec добавит, обновит или удалит.

```bash
openspec update --dry-run
```

```
2 file(s) would change:
  update  .agents/skills/openspec-propose/SKILL.md  (openspec)
  add     ~/.config/openspec/config.json  (openspec)
```

Предпросмотр также показывает глобальные навыки, которые могут измениться, если вы решите перейти на них. Используйте `--dry-run --force`, чтобы увидеть принудительное обновление.

**Вывод в формате JSON**

Комбинация `--dry-run --json` выводит план в виде одного документа JSON.

```json
{
  "changes": [
    { "path": ".agents/skills/openspec-propose/SKILL.md", "action": "update", "tool": "openspec" },
    { "path": "~/.config/openspec/config.json", "action": "add", "tool": "openspec" }
  ],
  "notes": [],
  "failures": [],
  "asks": false
}
```

| Поле | Содержимое |
|---|---|
| `changes[].path` | Путь относительно проекта. Файлы за пределами проекта, например глобальная конфигурация, отображаются как `~/...` либо как абсолютный путь вне домашнего каталога. |
| `changes[].action` | `add`, `update` или `delete`. Файл, новые байты которого совпадают со старыми, в список не включается. |
| `changes[].tool` | Настроенный инструмент, к которому относится файл, например `claude`. Файлы, не относящиеся ни к одному инструменту, имеют значение `openspec`: общие навыки в `.agents/skills/`, глобальная конфигурация и очистка устаревших артефактов. |
| `globalSkills` | Присутствует, только если глобальные навыки могут измениться. См. пример ниже. |
| `notes[]` | `{ code, message }` для промптов и предупреждений. При обычном обновлении массив пуст. |
| `failures[]` | `{ tool, error }` для каждой проблемы, которую OpenSpec может обнаружить до записи. Остальные инструменты планируются как обычно. |
| `asks` | Задал бы ли интерактивный запуск вопросы пользователю. С `--force` всегда `false`. Не учитывает запрос на обновление CLI. |

Проверяйте код возврата и `failures`, даже если `asks` равно `false`.

**Изменения глобальных навыков**

Эта часть плана показывает обновление, которое может заменить изменённый глобальный навык.

```json
{
  "globalSkills": {
    "write": "possible",
    "changes": [
      {
        "path": "~/.agents/skills/openspec-propose/SKILL.md",
        "action": "update",
        "edit": "edited"
      }
    ]
  }
}
```

| Поле в `globalSkills` | Содержимое |
|---|---|
| `write` | Выполняются ли глобальные изменения автоматически или требуют выбора. |
| `changes[]` | Для каждого затронутого файла: `path`, `action` и статус `edit`. |
| `toolSelectionPending` | `true`, если вы ещё не выбрали инструменты. Показываются только общие файлы навыков. |

| `write` | Значение |
|---|---|
| `definite` | OpenSpec планирует выполнить эти изменения автоматически. |
| `possible` | Изменения зависят от вашего ответа на промпт. |

| `edit` | Значение |
|---|---|
| `clean` | Правок не обнаружено, либо файл новый. |
| `edited` | Файл отличается от известной установленной версии. |
| `unknown` | OpenSpec не может проверить, редактировался ли файл. |

С `--force` в обновлении `definite` могут присутствовать и файлы `edited`, и файлы `unknown`.

**Ошибки**

При сбое до начала планирования всё равно выводится один документ JSON: пустой план плюс массив `status` с полями `severity`, `code` (`update_error`) и `message`. Код возврата — 1.

**Вывод**

Когда файлы всех инструментов соответствуют версии CLI:

```
✓ All 1 tool(s) up to date (v1.7.0)
  Tools: claude

Use --force to refresh files anyway.
```

Когда файлы инструмента созданы более старой версией CLI (или с флагом `--force`, который вместо этого выводит `Force updating 1 tool(s): claude`):

```
Updating 1 tool(s): claude (1.6.0 → 1.7.0)

✔ Updated Claude Code

✓ Updated: Claude Code (v1.7.0)
Tools: Claude Code
```

Обновление, затрагивающее инструмент на базе IDE, например Cursor или Kiro, завершается строкой `Restart your IDE to refresh skills.`

Без каталога `openspec/` или глобальной установки команда update завершается ошибкой.

```
✖ Error: No OpenSpec directory found. Run 'openspec init' first.
```

**Коды возврата**

| Код возврата | Значение |
|---|---|
| `0` | Обновление выполнено, обновлять было нечего либо построен план пробного запуска. |
| `1` | Обновление завершилось ошибкой либо план пробного запуска не удалось построить. |

Если вы отклоните обязательную замену или OpenSpec не сможет запросить подтверждение, обновление завершится с кодом 1.

Пробный запуск может завершиться с кодом 0 и всё же сообщить о проблемах в `failures`.

## openspec config

Просматривает и изменяет глобальную конфигурацию.

```bash
openspec config list                  # see current settings
openspec config set profile core      # change one value
openspec config profile               # interactive workflow picker
```

| Подкоманда | Описание |
|---|---|
| `path` | Вывести путь к файлу конфигурации. |
| `list` | Показать все текущие настройки. |
| `get <key>` | Вывести одно значение в необработанном виде для использования в скриптах. |
| `set <key> <value>` | Установить значение с приведением типа. |
| `unset <key>` | Удалить ключ, чтобы применялось значение по умолчанию. |
| `reset` | Сбросить всю конфигурацию к значениям по умолчанию. |
| `edit` | Открыть файл конфигурации в `$EDITOR`. |
| `profile [name]` | Настроить, какие процессы установлены. |

Конфигурация является глобальной для вашей машины и хранится в формате JSON по пути, который указывает `config path`: `$XDG_CONFIG_HOME/openspec/config.json`, если переменная задана, иначе `~/.config/openspec/config.json` (macOS, Linux) или `%APPDATA%\openspec\config.json` (Windows). Каждая подкоманда принимает флаг `--scope <scope>`, но сейчас работает только `global`. Любое другое значение области видимости завершает работу с кодом 1 и ошибкой `Error: Project-local config is not yet implemented`.

### openspec config path

```bash
openspec config path
```

```
/Users/you/.config/openspec/config.json
```

### openspec config list

```bash
openspec config list          # readable settings plus profile summary
openspec config list --json   # raw config as JSON
```

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести объект конфигурации в формате JSON. |

**Вывод**

Каждая настройка, за которой следует сводка профиля. В ней профиль помечается как явный или заданный по умолчанию, а `delivery` — как выведенный из обращения:

```
featureFlags: {}
profile: core
delivery: skills

Profile settings:
  profile: core (default)
  delivery: skills (retired in 2.0, ignored)
  workflows: propose, explore, apply, update, sync, archive (from core profile)
```

### openspec config get

```bash
openspec config get profile
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `key` | Ключ для чтения. Точки позволяют обращаться к вложенным значениям (`featureFlags.workspaces`). |

**Вывод**

Чистое значение, готовое для использования в скриптах. Объекты выводятся в виде компактного JSON:

```
core
```

**Коды возврата**

- `0`: значение выведено.
- `1`: у ключа нет значения, ничего не выводится.

### openspec config set

```bash
openspec config set profile core
openspec config set featureFlags.workspaces true
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `key` | Ключ для записи, с точками для вложенных значений. |
| `value` | Новое значение. `true`/`false` преобразуются в логические значения, числовые строки — в числа. |

**Опции**

| Флаг | Действие |
|---|---|
| `--string` | Сохранить значение как строку, пропустив приведение типов. |
| `--allow-unknown` | Разрешить ключи, неизвестные схеме. |

**Вывод**

```
Set featureFlags.workspaces = true
```

Ключ `delivery` по-прежнему принимается, поэтому старые скрипты продолжают работать, но он больше ни на что не влияет ([Переход на 2.0](../help/upgrade-to-2.md)):

```
Set delivery = "skills"
Note: delivery no longer changes anything; OpenSpec 2.0 installs skills only.
```

Неизвестные ключи и недопустимые значения приводят к завершению с кодом 1 до сохранения изменений:

```
Error: Invalid configuration key "bogus.key". Unknown top-level key "bogus".
Use "openspec config list" to see available keys.
Pass --allow-unknown to bypass this check.
```

```
Error: Invalid configuration - profile: Invalid option: expected one of "core"|"custom"
```

Если файл конфигурации существует, но не содержит JSON-объект — потому что это вообще невалидный JSON или потому что его корневым элементом является что-то другое, например `null` или массив — команды `config set`, `config unset` и `config profile` завершаются с кодом 1 и оставляют файл без изменений. Исправьте его с помощью `openspec config edit` или замените с помощью `openspec config reset --all`:

```
Error: /home/you/.config/openspec/config.json could not be parsed, so it was left unchanged.
Fix it with "openspec config edit", or reset it with "openspec config reset --all".
```

Пока файл не исправлен, телеметрия и фоновая проверка обновлений в `openspec update` остаются отключёнными. Явная команда `openspec version --check` по-прежнему выполняется.

### openspec config unset

```bash
openspec config unset profile
```

Удаляет ключ, чтобы снова применялось значение по умолчанию. Ключи со встроенными значениями по умолчанию всегда считаются установленными, поэтому команда сообщает об успехе, даже если вы никогда их не задавали:

```
Unset profile (reverted to default)
```

Для ключа, у которого вообще нет значения, выводится `Key "featureFlags.nothere" was not set`. В обоих случаях код возврата — 0. Если файл конфигурации не удаётся разобрать, команда завершается с кодом 1, как и в случае с `config set`.

### openspec config reset

```bash
openspec config reset --all      # asks for confirmation
openspec config reset --all -y   # no prompt
```

**Опции**

| Флаг | Действие |
|---|---|
| `--all` | Обязательный. Сбросить все настройки. |
| `-y, --yes` | Пропустить промпт подтверждения. |

**Вывод**

```
Configuration reset to defaults
```

Без флага `--all` команда завершается с кодом 1 и выводит строку использования.

**Коды возврата**

- `0`: сброс выполнен или вы ответили «нет» на промпт.
- `1`: отсутствует `--all`.
- `130`: промпт отменён с помощью Ctrl-C.

### openspec config edit

```bash
openspec config edit
```

Открывает файл конфигурации в `$EDITOR` (или в `$VISUAL`, если первая переменная не задана), предварительно создавая его со значениями по умолчанию, если файл отсутствует. После закрытия редактора выполняется валидация файла. Невалидный JSON или некорректная конфигурация приводят к завершению с кодом 1.

Значение переменной редактора может содержать аргументы и пути в кавычках, например `code --wait` или `"/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl" -w`. Строка разбивается на слова без участия командной оболочки, поэтому `$VAR`, `~` и `;` передаются буквально. Если редактор не может запуститься или завершается с ненулевым кодом, выводится однострочная ошибка и команда завершается с кодом 1.

Если редактор не настроен, команда завершается с кодом 1:

```
Error: No editor configured
Set the EDITOR or VISUAL environment variable to your preferred editor
Example: export EDITOR=vim
```

### openspec config profile

```bash
openspec config profile        # interactive picker (needs a terminal)
openspec config profile core   # apply the core profile directly
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Необязательное имя профиля. Существует только `core`. Он выбирает основные процессы. |

Без указания имени интерактивный селектор показывает текущие процессы, позволяет изменить их (список с флажками), выводит разницу изменений и, если вы находитесь внутри проекта OpenSpec, предлагает запустить `openspec update`. Вне терминала команда завершается с кодом 1:

```
Interactive mode required. Use `openspec config profile core` or set config via environment/flags.
```

**Вывод**

Изменённая конфигурация не применяется к проектам, пока они не будут обновлены:

```
Config updated. Run `openspec update` in your projects to apply.
```

**Коды возврата**

- `0`: профиль сохранён или вы оставили текущие настройки.
- `1`: неизвестный профиль, отсутствие терминала или сбой при выполнении предложенной команды `openspec update`.
- `130`: выбор отменён с помощью Ctrl-C.

## openspec list

Выводит список изменений или спецификаций (с флагом `--specs`).

```bash
openspec list                    # active changes, most recently modified first
openspec list --archived         # archived changes
openspec list --all              # active and archived changes
openspec list --specs            # specs with requirement counts
openspec list --json             # machine-readable, includes the resolved root
```

Строки формируются из содержимого `openspec/changes/` и `openspec/specs/` в разрешённом корне. По умолчанию при выводе списка изменений каталог `openspec/changes/archive/` пропускается.

**Опции**

| Флаг | Действие |
|---|---|
| `--specs` | Вывести список спецификаций вместо изменений. |
| `--changes` | Вывести список изменений. Это поведение по умолчанию. |
| `--archived` | Вывести только архивные изменения. Нельзя комбинировать с `--specs`. |
| `--all` | Вывести активные и архивные изменения. Нельзя комбинировать с `--specs`. Имеет приоритет над `--archived`. |
| `--sort <order>` | `recent` (сначала недавно изменённые) или `name`. По умолчанию: `recent`. Спецификации всегда сортируются по имени. |
| `--json` | Вывести JSON вместо таблицы. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

**Вывод**

По одной строке на каждое изменение: имя, статус задач, время последнего изменения. В колонке статуса отображается `No tasks`, `2/5 tasks` или `✓ Complete`.

```
Changes:
  add-rate-limit     No tasks      just now
```

Флаг `--all` группирует активные и архивные изменения под отдельными заголовками. В каждой группе используется выбранный порядок сортировки:

```
Changes:
  add-rate-limit     No tasks      just now

Archived Changes:
  2026-08-10-add-login     ✓ Complete    2d ago
```

```
Specs:
  api     requirements 1
```

Флаг `--json` добавляет количество задач и поле `status` со значением `no-tasks`, `in-progress` или `complete`:

```json
{
  "changes": [
    {
      "name": "add-rate-limit",
      "completedTasks": 0,
      "totalTasks": 0,
      "lastModified": "2026-08-11T13:44:40.171Z",
      "status": "no-tasks"
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

С флагом `--archived` или `--all` каждый объект изменения включает логическое поле `archived`. Объединённый массив использует выбранный порядок сортировки. Архивное изменение всё ещё может иметь статус `in-progress`, если в его отслеживаемом файле задач остались неотмеченные задачи. Без этих флагов структура JSON остаётся неизменной.

Если список пуст, выводится `No active changes found.`, `No archived changes found.`, `No changes found.` или `No specs found.`, а команда завершается с кодом 0.

Изменение представляет собой каталог непосредственно внутри `openspec/changes/`. В отличие от спецификаций, изменения не могут быть вложены в каталог пространства имён. Каталог вроде `changes/mobile/`, который лишь оборачивает изменение (`changes/mobile/refresh-token/`), выводится в списке со статусом `not a change`, за которым следует предупреждение с перечислением вложенных каталогов. Флаг `--json` помечает такую запись массивом `nested` и добавляет массив `warnings` на верхнем уровне. Команды `show`, `status`, `validate` и `archive` отклоняют такой каталог с тем же сообщением. Чтобы исправить это, переместите изменение на уровень выше и включите пространство имён в его имя:

```bash
mv openspec/changes/mobile/refresh-token openspec/changes/mobile-refresh-token
rmdir openspec/changes/mobile
```

**Коды возврата**

- `0`: список выведен, даже если он пуст.
- `1`: корень OpenSpec не найден (запуск вне проекта, не указан `--store`).

## openspec show

Выводит изменение или спецификацию в формате Markdown или JSON.

```bash
openspec show add-rate-limit              # change: prints proposal.md
openspec show add-rate-limit --diff       # change: append requirement diffs
openspec show api                         # spec: prints spec.md
openspec show api --json --no-scenarios   # spec JSON without scenario text
```

Если имя не указано, команда `show` предлагает выбрать тип (изменение или спецификация), а затем выводит список элементов для выбора. Вне интерактивного терминала она завершается с кодом 1 и выводит примеры прямого вызова.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `item-name` | Изменение или спецификация для отображения, по имени каталога (`add-rate-limit`, `api`). |

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести структурированный JSON вместо исходного Markdown. |
| `--type <change\|spec>` | Указать тип, если изменение и спецификация имеют одинаковое имя. |
| `--no-interactive` | Не показывать интерактивные промпты: отсутствие имени считается ошибкой. |
| `--deltas-only` | JSON, изменение: ограничить вывод дельтами. JSON изменения уже состоит только из дельт, поэтому вывод совпадает с обычным `--json`. |
| `--requirements-only` | Устаревший псевдоним для `--deltas-only`. Выводит предупреждение в stderr. |
| `--diff` | Изменение: добавить разницу дельт по каждому требованию. Для спецификаций игнорируется с предупреждением. |
| `--requirements` | JSON, спецификация: оставить текст требований, очистить массивы `scenarios`. |
| `--no-scenarios` | JSON, спецификация: тот же результат, что и с `--requirements`. |
| `-r, --requirement <id>` | JSON, спецификация: вывести одно требование по порядковому номеру (начиная с 1). Нельзя комбинировать с `--requirements`. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

Флаги, которые не применимы к определённому типу элемента, игнорируются с выводом предупреждения в stderr.

**Вывод**

Текстовый режим выводит содержимое напрямую без обработки: для изменения выводится его `proposal.md`, для спецификации — её `spec.md`.

```
# Add rate limiting

## Why
Unauthenticated clients can exhaust the API.

## What Changes
- Add per-client rate limiting to the public API.
```

Для изменения флаг `--diff` сначала выводит предложение, а затем раздел `Specifications Changed (diffs)`. Требования ADDED включают свой полный текст. Требования REMOVED сохраняют указанные автором поля Reason и Migration. Требования RENAMED показывают поля FROM и TO. Требования MODIFIED показывают унифицированный diff по сравнению с соответствующим основным требованием.

Если заголовок MODIFIED совпадает только после нормализации регистра или пробелов, вывод включает как diff, так и предупреждение о том, что при отправке в архив требуется точное совпадение. Если основная спецификация или требование отсутствуют, выводится предупреждение и полный блок дельты. Блок MODIFIED без текстовых различий выводит `(no textual changes)`.

Изменение с флагом `--json` имеет структуру дельт:

```json
{
  "id": "add-rate-limit",
  "title": "Add rate limiting",
  "deltaCount": 1,
  "deltas": [
    {
      "spec": "api",
      "operation": "ADDED",
      "description": "Add requirement: The API SHALL limit each client to 100 requests per minute.",
      "requirement": {
        "name": "Rate limit",
        "text": "The API SHALL limit each client to 100 requests per minute.",
        "scenarios": [
          {
            "name": "Client exceeds the limit",
            "rawText": "- **WHEN** a client sends its 101st request within a minute\n- **THEN** the API responds 429"
          }
        ]
      },
      ...
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

Каждое требование содержит поле `name` — текст заголовка после `Requirement:`. Именно по этому имени при работе с архивом сопоставляются записи MODIFIED, REMOVED и RENAMED. Каждый сценарий содержит поле `name` — текст заголовка после `Scenario:`. Завершающая последовательность символов `#` в любом из этих заголовков не является частью имени.

Комбинация `--json --diff` сохраняет эту структуру верхнего уровня. Дельта MODIFIED получает строковое поле `diff`, строковое поле `warning` или оба сразу. Остальные операции остаются без изменений. Пустая строка `diff` означает, что основной блок и блок дельты текстуально идентичны.

Спецификация с флагом `--json` выводит список своих требований со сценариями. Требования и сценарии содержат те же поля `name`, что и в JSON изменения:

```json
{
  "id": "api",
  "title": "api",
  "overview": "Public HTTP API behavior.",
  "requirementCount": 1,
  "requirements": [
    {
      "name": "Health endpoint",
      "text": "The API SHALL expose a health endpoint.",
      "scenarios": [
        {
          "name": "Health check succeeds",
          "rawText": "- **WHEN** a client requests GET /health\n- **THEN** the API responds 200"
        }
      ]
    }
  ],
  "metadata": {
    "version": "1.0.0",
    "format": "openspec"
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

При указании неизвестного имени предлагаются похожие варианты: `Unknown item 'does-not-exist'. Did you mean: add-rate-limit, api?`. Если имя совпадает одновременно с изменением и со спецификацией, выводится ошибка с просьбой указать `--type`.

**Коды возврата**

- `0`: элемент выведен.
- `1`: неизвестное или неоднозначное имя, не указано имя вне терминала, индекс `-r` выходит за допустимые пределы, флаг `--requirements` скомбинирован с `-r`, либо не удаётся прочитать дельту или основную спецификацию для `--diff`.

## openspec view

Выводит на один экран дашборд спецификаций и изменений.

```bash
openspec view   # project summary in one screen
```

Команда `view` однократно выводит дашборд и завершает работу. Она не считывает нажатия клавиш. Изменения группируются по прогрессу задач: черновики (`Draft` — задач пока нет), активные (`Active` — задачи в работе, с индикатором выполнения и процентом), завершённые (`Completed` — все задачи отмечены). Спецификации выводятся с количеством требований, по убыванию.

**Опции**

| Флаг | Действие |
|---|---|
| `--store <id>` | Использовать зарегистрированное хранилище как корень OpenSpec вместо текущего проекта. |

**Вывод**

```
OpenSpec Dashboard

════════════════════════════════════════════════════════════
Summary:
  ● Specifications: 1 specs, 1 requirements
  ● Draft Changes: 1
  ● Active Changes: 0 in progress
  ● Completed Changes: 0

Draft Changes
────────────────────────────────────────────────────────────
  ○ add-rate-limit

Specifications
────────────────────────────────────────────────────────────
  ▪ api                            1 requirement

════════════════════════════════════════════════════════════

Use openspec list --changes or openspec list --specs for detailed views
```

Строка сводки `Task Progress` появляется, когда в каком-либо изменении есть задачи в работе.

Для каждого активного изменения под индикатором выполнения задач также отображаются его схема и состояния артефактов:

```text
    └─ [spec-driven] proposal✓ specs→ design→ tasks✓
```

| Маркер | Состояние артефакта |
|---|---|
| `✓` | Результат существует. Существующий артефакт задач считается готовым, даже если его чеклист не завершён. |
| `→` | Готов к созданию. |
| Без маркера | Заблокирован отсутствующей зависимостью. |
| `(skipped)` | Изменение пропускает его. |

Если процесс не удаётся загрузить, `view` выводит предупреждение и оставляет прогресс задач этого изменения видимым. Запустите `openspec status --change <name>`, чтобы проверить процесс отдельно. После `openspec view --store <id>` передайте тот же флаг `--store <id>` команде `status`.

**Коды возврата**

- `0`: дашборд выведен.
- `1`: корень OpenSpec не найден (запуск вне проекта, без `--store`).

## openspec validate

Проверяет изменения и спецификации на структурные ошибки.

```bash
openspec validate add-rate-limit   # one change or spec, by name
openspec validate --all            # every change and spec
```

Если не указано ни имя, ни флаг массовой проверки, `validate` предложит выбрать элементы. Вне интерактивного терминала команда завершается с кодом 1 и выводит доступные флаги массовой проверки.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `item-name` | Изменение или спецификация для валидации, по имени каталога (`add-rate-limit`, `api`). |

**Опции**

| Флаг | Действие |
|---|---|
| `--all` | Выполнить валидацию всех изменений и спецификаций, а также блока `lifecycle:` в `openspec/config.yaml`, если он есть. |
| `--changes` | Выполнить валидацию всех изменений. |
| `--specs` | Выполнить валидацию всех спецификаций. |
| `--archived` | Проверить завершённость задач в архивных изменениях без валидации применённых ими дельт спецификаций. |
| `--strict` | Считать предупреждения ошибками. |
| `--type <change\|spec>` | Указать тип, когда изменение и спецификация имеют одинаковое имя. |
| `--json` | Вывести структурированный отчёт вместо текста. |
| `--report <mode>` | Массовый вывод: `full` (по умолчанию) или `findings`. Требует явного указания области массовой проверки. |
| `--concurrency <n>` | Максимум параллельных валидаций при массовом запуске. По умолчанию: `OPENSPEC_CONCURRENCY`, иначе 6. |
| `--no-interactive` | Никогда не запрашивать ввод: отсутствующее или неоднозначное имя считается ошибкой. |
| `--store <id>` | Использовать зарегистрированное хранилище как корень OpenSpec вместо текущего проекта. |

**Вывод**

При массовом запуске выводится по одной строке состояния на элемент, затем найденные замечания, а в конце — итоги:

```
✓ change/add-rate-limit
✓ spec/api
Totals: 2 passed, 0 failed (2 items)
```

С флагом `--all` и блоком `lifecycle:` в config.yaml запуск добавляет элемент `config/lifecycle`. В `--json` у него `"id": "lifecycle"` и `"type": "config"`, а в `summary.byType` появляется запись `config`. Невалидный блок перечисляет каждую проблему и указывает на команду, которая её объясняет:

```
✓ change/add-rate-limit
✗ config/lifecycle
  ✗ [ERROR] lifecycle: lifecycle.triggers[1] sets 'policy', which is not supported yet. Remove it: triggers support 'mode' (suggest or auto) only.
Totals: 1 passed, 1 failed (2 items)
Details: openspec lifecycle actions
```

Флаги `--changes`, `--specs` и запуски для одного элемента никогда не проверяют `lifecycle:`.

**Замечания по чекбоксам задач**

Прогресс учитывает только чекбоксы, поэтому файл задач, оформленный обычным маркированным списком, воспринимается как ноль задач: `openspec list` и `openspec status` сообщают об отсутствии работы, а `openspec archive` ничего не помечает как незавершённое. Валидация выдаёт предупреждение `WARNING` для каждого отслеживаемого файла задач, в котором работа перечислена без чекбоксов:

```text
⚠ [WARNING] tasks.md: This change counts as 0 tasks: no line in its tracked task files is a checkbox, so "openspec list" and "openspec status" report no work and "openspec archive" has nothing to flag as incomplete. Write each task as "- [ ] 1.1 Description".
```

Предупреждение срабатывает только тогда, когда во всём наборе отслеживаемых файлов изменения нет ни одного чекбокса. Один текстовый файл рядом с настоящим чеклистом не вызывает предупреждения, а редактируемое изменение сохраняет свой прогресс, как только появляется хотя бы один чекбокс. Флаг `--strict` превращает предупреждение в ошибку. Номер строки доступен в отчёте `--json`.

Ограждённые код-блоки, HTML-комментарии, YAML frontmatter и код с отступом не сканируются, поэтому вставленный пример вывода терминала никогда не будет ошибочно принят за список задач.

**Замечания по слиянию при отправке в архив**

Для изменений `validate` запускает построитель слияния архива против текущих основных спецификаций без записи файлов. Конфликты слияния, такие как отсутствующая цель `MODIFIED` или конфликтующее требование `ADDED`, выводятся с уровнем `INFO`:

```text
ℹ [INFO] api/spec.md: Archive would refuse this delta: api MODIFIED failed for header "### Requirement: Rate limiting" - not found
```

Эти замечания появляются даже при успешной валидации, как в текстовом, так и в JSON-выводе. Уровень `INFO` никогда не меняет код возврата, в том числе с флагом `--strict`: отсутствующая цель может относиться к соседнему изменению, которое ещё не отправлено в архив. Дельты, уже синхронизированные с основными спецификациями, следуют существующим правилам слияния архива.

Эта проверка не запускает последующую валидацию объединённых спецификаций или проверки вывода из эксплуатации, которые выполняет архив. Чистый отчёт не гарантирует успешного завершения команды `archive`.

Если предварительная проверка слияния не может запуститься, замечание `INFO` объяснит причину. Существующие замечания валидации и код возврата остаются без изменений.

Для элемента, не прошедшего проверку, перечисляется каждая проблема и способ её исправления:

```
Change 'add-rate-limit' has issues
✗ [ERROR] api/spec.md: ADDED "Rate limiting" must include at least one scenario
Next steps:
  - Ensure change has deltas in specs/: use headers ## ADDED/MODIFIED/REMOVED/RENAMED Requirements
  - Each requirement MUST include at least one #### Scenario: block
  - Debug parsed deltas: openspec show add-rate-limit --json --deltas-only
```

Флаг `--json` выводит единый отчёт за запуск:

```json
{
  "items": [
    {
      "id": "add-rate-limit",
      "type": "change",
      "valid": true,
      "issues": [],
      "durationMs": 2
    }
  ],
  "summary": {
    "totals": {
      "items": 1,
      "passed": 1,
      "failed": 0
    },
    "byType": {
      "change": {
        "items": 1,
        "passed": 1,
        "failed": 0
      }
    }
  },
  "version": "1.0",
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

Записи в `issues` содержат поле `level` со значением `ERROR`, `WARNING` или `INFO`.

**Коды возврата**

- `0`: каждый проверенный элемент прошёл валидацию, включая пустую область массовой проверки.
- `1`: элемент не прошёл проверку, запрос отчёта некорректен, файл `openspec/config.yaml` не удаётся прочитать или он не является валидным YAML, либо выполнение завершилось ошибкой (например, неизвестное имя или отсутствует корень OpenSpec). Если конфигурацию не удаётся прочитать или разобрать, выполнение останавливается до проверки каких-либо элементов; с флагом `--json` это возвращается как единственная запись в `status` с кодом `unreadable_config` или `unparseable_config`.

### --report full|findings

Выбирает формат вывода для явно заданной области массовой валидации:

- **`full`**: каждый элемент. Это поведение по умолчанию. Явный флаг `--report full` сохраняет существующую структуру вывода без добавления метаданных отчёта.
- **`findings`**: только элементы с замечаниями, включая прошедшие проверку элементы с предупреждениями или информационными сообщениями. Валидацию по-прежнему проходит каждый элемент. Итоги, поведение в строгом режиме и коды возврата не меняются.

```bash
openspec validate --all --report findings
openspec validate --archived --report findings --json
```

**Области проверки**

| Флаги | Значение `report.scope` в режиме findings |
|---|---|
| `--all` | `all` |
| `--changes` | `changes` |
| `--specs` | `specs` |
| `--changes --specs`, или `--all` с любым из этих флагов | `all` |
| `--archived` | `archived` |

Оба явных режима отчёта отклоняют позиционное имя элемента, отсутствие области массовой проверки или совмещение архивной и активной областей.

#### Текстовый вывод замечаний

**Человекочитаемый вывод**: в stdout выводится `Scope: <scope> (<count> items)`, а затем итоги. Если элементов с замечаниями нет:

```text
Scope: all (2 items)
No item findings.
Totals: 2 passed, 0 failed (2 items)
```

Метки элементов с замечаниями, уровни серьёзности, пути и сообщения выводятся в stderr. При ошибках в активной области после итогов сохраняется подсказка `Details:` для повторного запуска. Перед отчётом могут выводиться стандартный баннер корня и индикатор прогресса.

#### JSON-вывод замечаний

`--report findings --json` выводит один документ. В этом примере два элемента без замечаний:

```json
{
  "report": {
    "kind": "validation-findings",
    "version": "1.0",
    "scope": "all",
    "returnedItems": 0,
    "totalItems": 2
  },
  "itemFindings": [],
  "summary": {
    "totals": { "items": 2, "passed": 2, "failed": 0 },
    "byType": {
      "change": { "items": 1, "passed": 1, "failed": 0 },
      "spec": { "items": 1, "passed": 1, "failed": 0 }
    }
  },
  "root": { "path": "/Users/you/projects/my-app", "source": "nearest" }
}
```

- **`report.kind` и `report.version`**: идентифицируют структуру `validation-findings` версии `1.0`. Полей `version` или `items` на верхнем уровне нет.
- **`report.returnedItems` и `report.totalItems`**: количество возвращённых записей и общее количество проверенных элементов соответственно.
- **`itemFindings`**: полные записи элементов, у которых массив `issues` не пуст. Включает проблемы уровней `ERROR`, `WARNING` и `INFO`. Каждая запись сохраняет `id`, `type`, `valid`, `issues` и `durationMs`. Архивные элементы используют `type: "change"`.
- **`summary`**: общие итоги запуска и счётчики по типам, а не счётчики возвращённого подмножества. Пустая область даёт нулевые итоги и код возврата 0.
- **`root`**: те же метаданные выбранного корня, что и в полном отчёте.

**Сохранение записей**: возвращённые элементы сохраняют порядок полного отчёта и любые дополнительные поля в элементах или замечаниях. Фильтрация не перезаписывает сообщения или координаты, включая необязательные поля `line` и `column`.

**Ошибки выполнения команды**: ошибки выбора корня или обнаружения элементов сохраняют существующую диагностику `status` и завершаются с кодом 1. Они не возвращают ни завершённый отчёт о замечаниях, ни успешный пустой отчёт.

#### Некорректные запросы отчёта

Оба явных режима отчёта отклоняют следующие запросы ещё до выбора корня или обнаружения элементов:

- Неподдерживаемое значение отчёта, включая пустую строку.
- Позиционное имя элемента, даже вместе с флагом массовой проверки.
- Отсутствие явно заданной области массовой проверки.
- Флаг `--archived` в сочетании с `--all`, `--changes` или `--specs`.

В режиме JSON отклонённый запрос завершается с кодом 1 и возвращает только массив `status` из одного элемента. Полей `root` или данных отчёта в нём нет:

```bash
openspec validate --all --report bogus --json
```

```json
{
  "status": [
    {
      "severity": "error",
      "code": "invalid_validation_report_request",
      "message": "Unknown validation report 'bogus'.",
      "fix": "Use --report full|findings with --all, --changes, --specs, or --archived, without an item name. Do not combine archived and active scopes."
    }
  ]
}
```

В человекочитаемом режиме ошибка выводится в stderr. Одиночный флаг `--report` без значения вызывает синтаксическую ошибку Commander в stderr, в том числе с `--json`; диагностическая обёртка в этом случае не используется.

#### Внешняя фильтрация полного отчёта

Для получения собственного представления JSON отфильтруйте полный отчёт с помощью `jq` или PowerShell. Эти примеры скриптов сохраняют код возврата валидации и оставляют документы с ошибками команд без изменений.

В Bash с `jq`:

```bash
if validation_json=$(openspec validate --all --json); then
  validation_exit=0
else
  validation_exit=$?
fi
printf '%s\n' "$validation_json" |
  jq 'if has("items") then .items |= map(select(.issues | length > 0)) else . end'
exit "$validation_exit"
```

В PowerShell:

```powershell
$validationJson = openspec validate --all --json
$validationExit = $LASTEXITCODE
$validationReport = $validationJson | ConvertFrom-Json
if ($validationReport.PSObject.Properties.Name -contains 'items') {
  $validationReport.items = @($validationReport.items | Where-Object { $_.issues.Count -gt 0 })
}
$validationReport | ConvertTo-Json -Depth 100
exit $validationExit
```

Такие пользовательские представления сохраняют ключи полного отчёта, но исключают элементы без замечаний. Они не являются ни полными отчётами версии v1, ни версионированной структурой `--report findings`.

## openspec archive

Перемещает завершённое изменение в архив и обновляет основные спецификации.

При работе с ИИ-агентом используйте [навык архивации](skills.md#openspec-archive-change). CLI применяет фиксированные правила слияния и может отклонить изменения спецификаций, которые навык способен согласовать с учётом контекста.

**Режим сопровождения:** мы исправляем ошибки в детерминированной реализации слияния, но не планируем добавлять в неё новые возможности. Существующие процессы CLI остаются поддерживаемыми. Мы намерены заменить реализацию слияния и до внесения несовместимых изменений предоставим путь миграции для скриптов и CI. См. [#2033](https://github.com/Fission-AI/OpenSpec/issues/2033).

```bash
openspec archive add-rate-limit -y                # archive one change, merge its deltas
openspec archive add-rate-limit -y --skip-specs   # archive without touching the specs
```

Если имя не указано, `archive` предложит выбрать изменение. Вне интерактивного терминала команда завершается с кодом 1 и выводит команду для повторного запуска.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `change-name` | Изменение для отправки в архив, по имени каталога (`add-rate-limit`). |

**Опции**

| Флаг | Действие |
|---|---|
| `-y, --yes` | Ответить «да» на все запросы подтверждения: обновление спецификаций, незавершённые задачи, пропуск валидации. |
| `--skip-specs` | Отправить в архив без изменения основных спецификаций (для инфраструктурных, инструментальных или чисто документационных изменений). |
| `--no-validate` | Пропустить валидацию. Команда `archive` сначала запросит подтверждение, а флаг `-y` ответит на него автоматически. |
| `--json` | Вывести структурированный результат вместо текста. Требует `--yes` для подтверждения обновления спецификаций. |
| `--store <id>` | Использовать зарегистрированное хранилище как корень OpenSpec вместо текущего проекта. |

**Вывод**

При успешном запуске выводится состояние задач, предварительный просмотр обновлений спецификаций, результат их применения и имя каталога в архиве:

```
Task status: ✓ Complete

Specs to update:
  api: update
Applying changes to openspec/specs/api/spec.md:
  + 1 added
Totals: + 1, ~ 0, - 0, → 0
Specs updated successfully.
Change 'add-rate-limit' archived as '2026-08-11-add-rate-limit'.
```

Папка изменения целиком перемещается в `openspec/changes/archive/2026-08-11-add-rate-limit/`, а к её имени добавляется префикс с текущей датой. Каждая дельта сливается со своей основной спецификацией: требование ADDED в примере выше было добавлено в конец файла `openspec/specs/api/spec.md`. Без флага `-y` команда `archive` показывает предварительный просмотр и запрашивает подтверждение перед обновлением. При отказе изменение всё равно перемещается в архив, но спецификации остаются нетронутыми.

С флагами `--json --yes`:

```json
{
  "archive": {
    "change": "add-rate-limit",
    "archivedAs": "2026-08-11-add-rate-limit",
    "path": "/Users/you/projects/my-app/openspec/changes/archive/2026-08-11-add-rate-limit",
    "specsUpdated": true,
    "totals": {
      "added": 1,
      "modified": 0,
      "removed": 0,
      "renamed": 0
    }
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

Команда `archive` сначала выполняет валидацию изменения и отклоняет его при наличии ошибок:

```
Validation errors in change delta specs:
  ✗ ADDED "Rate limiting" must include at least one scenario

Validation failed. Please fix the errors before archiving.
To skip validation (not recommended), use --no-validate flag.
```

Незавершённые задачи вызывают предупреждение, но не блокируют процесс. В интерактивном режиме `archive` спрашивает, нужно ли продолжить, а с флагом `-y` продолжает работу автоматически:

```
Task status: 1/2 tasks
Warning: 1 incomplete task(s) found. Continuing due to --yes flag.
```

**Коды возврата**

- `0`: изменение отправлено в архив, с обновлением спецификаций или без него.
- `1`: валидация не пройдена, имя изменения неизвестно или требовалось подтверждение, на которое не удалось получить ответ.

## openspec new

Создаёт новый каталог изменения.

```bash
openspec new change add-caching                                # metadata only
openspec new change add-search --goal "Users can search docs"  # record a goal
```

У `new` есть одна подкоманда — `new change <name>`. Она создаёт каталог `openspec/changes/<name>/`, содержащий один [файл метаданных `.openspec.yaml`](configuration/change-metadata.md):

```yaml
schema: spec-driven
created: 2026-08-11
```

В проекте, который подключает [пресеты](../customize/presets.md), в файле вместо `schema` указан `preset`.

Артефакты (предложение, спецификации, дизайн, задачи) здесь не создаются. Вы напишете их позже, а команда `openspec status` подскажет, какой из них следующий.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Имя каталога для изменения (`add-caching`). |

**Опции**

| Флаг | Действие |
|---|---|
| `--description <text>` | Также создать файл `README.md` в каталоге изменения с этим текстом. |
| `--goal <text>` | Сохранить строку `goal:` в `.openspec.yaml`. |
| `--preset <name>` | [Пресет](../customize/presets.md) для изменения. По умолчанию: первый из подключённых в `openspec/config.yaml`. |
| `--schema <name>` | Схема процесса для изменения без пресета. По умолчанию: `spec-driven` — единственная поставляемая схема. Нельзя комбинировать с `--preset`. |
| `--json` | Вывести созданное изменение в формате JSON вместо текста. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

**Вывод**

```
Created change 'add-caching' at openspec/changes/add-caching/
Schema: spec-driven
Next: openspec status --change add-caching
```

Если изменение использует пресет, за строкой `Schema:` следует строка `Preset:`, а в JSON ниже у `change` есть поле `preset`.

Если каталог `openspec/` не найден, `new change` создаёт его в текущем каталоге и сообщает об этом:

```
Created change 'add-caching' at openspec/changes/add-caching/
Schema: spec-driven
Next: openspec status --change add-caching

Note: no OpenSpec root was found here, so one was created at openspec/.
Run `openspec init` to finish setting this project up, or delete that directory if you meant a different project.
```

Это уведомление направляется в stdout вместе с остальным текстом для пользователя и никогда не отображается с флагом `--json`.

С флагом `--json` в проекте, где уже есть `openspec/`:

```json
{
  "change": {
    "id": "add-caching",
    "path": "/Users/you/projects/my-app/openspec/changes/add-caching",
    "metadataPath": "/Users/you/projects/my-app/openspec/changes/add-caching/.openspec.yaml",
    "schema": "spec-driven"
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

Если каталог `openspec/` не был найден и команда `new change` создала его, JSON имеет ту же структуру. Поле `root.path` указывает на каталог, из которого была запущена команда, а `root.source` имеет значение `implicit`:

```json
"root": {
  "path": "/Users/you/projects/my-app",
  "source": "implicit"
}
```

**Коды возврата**

- `0`: изменение создано.
- `1`: изменение уже существует, указана неизвестная схема, пресет не подключён либо `--preset` и `--schema` указаны вместе.

## openspec status

Сообщает статус готовности артефактов для одного изменения или для всех активных изменений.

```bash
openspec status --change add-rate-limit          # checklist view
openspec status --change add-rate-limit --json   # structured report
openspec status --all                            # every active change
openspec status --all --json                     # one batch report
```

Если есть активные изменения, укажите ровно один из флагов: `--change` или `--all`. Без них команда завершается с кодом 1 и выводит список доступных изменений, даже если существует только одно:

```text
✖ Error: Missing required option --change (or --all for every active change). Available changes:
  add-rate-limit
```

Если в проекте нет активных изменений, команда выводит `No active changes. Create one with: openspec new change <name>` и завершается с кодом 0 даже без обоих флагов. С флагами `--all --json` то же пустое состояние выглядит как `{ "changes": [], "message": "No active changes.", "root": ... }`.

**Опции**

| Флаг | Действие |
|---|---|
| `--change <id>` | Изменение для отчёта (по имени каталога). |
| `--all` | Отчёт по каждому активному изменению с сортировкой по имени. Нельзя комбинировать с `--change`. |
| `--schema <name>` | Переопределить схему изменения. Неизвестное имя вызовет ошибку. |
| `--json` | Вывести структурированный отчёт вместо текста. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

**Вывод**

Чек-лист артефактов схемы: `[x]` — готово, `[ ]` — готово к написанию, `[-]` — заблокировано, пока не появятся артефакты, от которых оно зависит.

```
Change: add-rate-limit
Schema: spec-driven
Change root: /Users/you/projects/my-app/openspec/changes/add-rate-limit
Progress: 2/4 artifacts complete

[x] proposal
[x] specs
[ ] design
[-] tasks (blocked by: design)

Next: openspec instructions design --change "add-rate-limit" --json
```

Если изменение использует [пресет](../customize/presets.md), за строкой `Schema:` следует строка `Preset:`, а в JSON есть поле `preset`.

В строке `Next:` указана единственная команда, которая продвигает изменение вперёд, поэтому вызова `openspec status` достаточно, чтобы продолжить работу над изменением в новой сессии. Пока планирование не завершено, в ней указывается следующий готовый к написанию артефакт, а когда все артефакты планирования созданы — команда `openspec instructions apply`:

```
[x] proposal
[x] specs
[x] design
[x] tasks

All planning artifacts complete!
Next: openspec instructions apply --change "add-rate-limit" --json
```

Она включает флаг `--store <id>`, если разрешённый корень является хранилищем, и содержит ту же команду, что и поле `nextSteps` в JSON.

Флаг `--json` добавляет зависимости для каждого артефакта, полные пути к файлам и рекомендуемый следующий шаг. Сокращённый пример:

```json
{
  "changeName": "add-rate-limit",
  "schemaName": "spec-driven",
  "isComplete": false,
  "nextSteps": [
    "Run openspec instructions design --change \"add-rate-limit\" --json before writing that artifact."
  ],
  "artifacts": [
    {
      "id": "proposal",
      "outputPath": "proposal.md",
      "status": "done",
      "requires": []
    },
    {
      "id": "design",
      "outputPath": "design.md",
      "status": "ready",
      "requires": [
        "proposal"
      ]
    },
    {
      "id": "tasks",
      "outputPath": "tasks.md",
      "status": "blocked",
      "requires": [
        "specs",
        "design"
      ],
      "missingDeps": [
        "design"
      ]
    }
  ]
}
```

С флагами `--all --json` массив `changes` содержит такой же объект статуса для каждого изменения, но без поля `root` внутри отдельных изменений. Выбранный корень указывается один раз на верхнем уровне. В этом примере поля статуса каждого изменения, показанные выше, сокращены:

```json
{
  "changes": [
    {
      "changeName": "add-rate-limit",
      "schemaName": "spec-driven",
      "artifacts": []
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

Если одно из изменений не удаётся загрузить, пакетная обработка продолжается. Его запись будет содержать `changeName` и диагностику в `status`, а остальные записи останутся доступными. Команда завершается с кодом 1, в том числе в режиме JSON, чтобы система CI не приняла неполный отчёт как успешный. Вывод JSON при этом остаётся единым валидным документом.

**Коды возврата**

- `0`: все запрошенные статусы выведены; пустой отчёт с `--all` также возвращает 0.
- `1`: не удалось загрузить запрошенное изменение, отсутствует флаг `--change` или `--all`, оба флага указаны одновременно, изменение не существует или указана неизвестная схема при переопределении.

## openspec instructions

Выводит инструкции для создания артефакта или изменения, применения изменения или архивации. Ваш агент запускает эту команду во время процесса, чтобы получить текст инструкции для своего следующего шага.

```bash
openspec instructions create                             # inputs for creating a new change
openspec instructions proposal --change add-rate-limit   # how to write one artifact
openspec instructions apply --change add-rate-limit      # how to implement the change
openspec instructions archive --change add-rate-limit    # inputs for archiving
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `artifact` | Идентификатор артефакта из схемы (`proposal`, `specs`, `design`, `tasks` в `spec-driven`) или зарезервированные слова `create`, `apply` и `archive`. С `--change` команда `create` читает артефакт схемы с именем `create`. |

**Опции**

| Флаг | Действие |
|---|---|
| `--change <id>` | Изменение, для которого генерируются инструкции. Обязательный флаг, кроме `create`. |
| `--schema <name>` | Переопределить схему изменения. С `create` — не использовать пресет. |
| `--preset <name>` | Только для `create`: [пресет](../customize/presets.md), который будет использовать изменение. По умолчанию: первый из подключённых в `openspec/config.yaml`. Нельзя комбинировать с `--schema`. |
| `--json` | Вывести структурированный объект вместо текста. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

**Вывод**

Форма для артефакта выводит один блок инструкций: задачу, целевой файл для записи, правила его написания, шаблон артефакта и то, какие шаги разблокирует его завершение.

```
<artifact id="proposal" change="add-rate-limit" schema="spec-driven">

<task>
Create the proposal artifact for change "add-rate-limit".
Initial proposal document outlining the change
</task>

<output>
Write to: /Users/you/projects/my-app/openspec/changes/add-rate-limit/proposal.md
</output>

<instruction>
Create the proposal document that establishes WHY this change is needed.
...
```

Форма `apply` выводит файлы контекста, прогресс выполнения задач и рабочую инструкцию:

```
## Apply: add-rate-limit
Schema: spec-driven

### Context Files
- proposal: /Users/you/projects/my-app/openspec/changes/add-rate-limit/proposal.md
- specs: /Users/you/projects/my-app/openspec/changes/add-rate-limit/specs/api/spec.md
- tasks: /Users/you/projects/my-app/openspec/changes/add-rate-limit/tasks.md

### Progress
1/3 complete

### Tasks
- [x] 1.1 Add rate limit middleware
- [ ] 1.2 Return 429 with Retry-After header
- [ ] 1.3 Add tests for burst traffic

### Instruction
Read context files, work through pending tasks, mark complete as you go.
Pause if you hit blockers or need clarification.

No project context or operation guidance configured.
```

Если изменение использует [пресет](../customize/presets.md), каждая форма включает его настройки. Также выводится строка `Preset:`, а в JSON есть поле `preset`.

Если обязательные артефакты отсутствуют, `apply` сообщает `### ⚠️ Blocked` и перечисляет их. Форма `archive` выводит имя изменения, а также контекст проекта и указания по операциям из конфигурации. Если ничего из этого не настроено, выводится соответствующее сообщение без дополнительных данных.

С флагом `--json` каждая форма возвращает один объект. Форма для артефакта начинается так:

```json
{
  "changeName": "add-rate-limit",
  "artifactId": "proposal",
  "schemaName": "spec-driven",
  "changeDir": "/Users/you/projects/my-app/openspec/changes/add-rate-limit",
  ...
```

и продолжается полями `outputPath`, `existingOutputPaths`, полными строками `instruction` и `template`, `dependencies`, `unlocks` и `root`. Форма `apply` содержит поля `contextFiles`, `progress`, `tasks`, `taskTrackingConfigured`, `state` (`blocked`, `ready`, `all_done`) и `instruction`.

`create` не требует изменения. Он выводит контекст проекта, а с `--json` возвращает `context` (если он есть), `root` и перечисленные ниже поля жизненного цикла. Если корень OpenSpec не найден, команда завершается с кодом 1, а JSON содержит `"root": null` и диагностику `status`.

Каждая запись в `tasks` содержит `id`, `description`, `done`, `sourcePath` и `line`. Поле `sourcePath` — это абсолютный путь к отслеживаемому файлу, из которого получена задача. Поле `line` — номер строки с чекбоксом задачи в этом файле (нумерация с единицы). Поле `description` — полный текст задачи: задача, перенесённая на несколько строк, возвращается одной строкой, при этом завершающий перенос `\` удаляется.

Поле `taskTrackingConfigured` всегда имеет логический тип: `true`, когда в схеме задано непустое значение [`apply.tracks`](schemas/schema-yaml.md#tracks), даже если ни один файл не совпал, и `false` в противном случае. Если совпавший отслеживаемый файл не удаётся прочитать, `unavailableTrackingFiles` содержит его абсолютный путь `path` и причину ошибки `reason`. Это поле опускается, когда все совпавшие файлы доступны для чтения. Доступные файлы по-прежнему учитываются в `tasks` и `progress`, но `state` не может принять значение `all_done`, пока не будут прочитаны все совпавшие файлы.

**Поля жизненного цикла**

Команды `create`, `apply` и `archive` добавляют необязательное поле `lifecycle`, когда для хуков этого шага настроены [действия жизненного цикла](../customize/lifecycle-actions.md):

| Поле | Содержимое |
|---|---|
| `before` | Действия для `change.<step>.before` в порядке триггеров. |
| `completed` | Действия для `change.<step>.completed` в порядке триггеров. |
| `handling` | Инструкции для агента: когда запускать каждое действие и как соблюдать его режим. Формулировка может меняться между релизами. |

Каждое действие содержит `id`, `mode`, `title`, `instructions` и `description`, если он задан. Контрольная точка без действий опускается, а `lifecycle` опускается, если не подходит ни один триггер.

```json
"lifecycle": {
  "before": [
    {
      "id": "check-requirements",
      "mode": "suggest",
      "title": "Check linked requirements before implementation",
      "description": "Flag missing or conflicting requirements from the linked issue.",
      "instructions": "Read the change's planning artifacts and its linked issue.\n..."
    }
  ],
  "handling": "..."
}
```

Если блок `lifecycle:` невалиден, вместо этого в выводе присутствует `lifecycleError` с полями `message`, `issues` (по одной строке на проблему) и `fix`. Остальной вывод не меняется, а команда по-прежнему завершается с кодом 0. Текстовый вывод печатает ту же информацию в разделе `### Lifecycle Actions` или `### Lifecycle Config Error`.

**Как встроенные процессы используют эти поля**

- Хуки создания применяются во всех пяти процессах-создателях: New, Propose, Fast-forward, подтверждённая запись в Explore и Onboard. Неудачное создание пропускает завершение, а возобновление существующего изменения не повторяет действия Create.
- Заблокированный Apply пропускает обе контрольные точки. Приостановленный Apply пропускает завершение. Уже завершённый Apply повторно выполняет только завершение.
- Отмена архивации или конфликт при предварительной проверке пропускает обе контрольные точки. Массовая архивация обрабатывает каждое изменение отдельно. Завершение следует за успешным перемещением, даже без синхронизации спецификаций.
- Сбой первоначального чтения инструкций при архивации или массовой архивации допускает продолжение без действий, но возвращённый `lifecycleError` останавливает соответствующие операции записи.
- Встроенные процессы используют список действий первоначальной операции.

**Коды возврата**

- `0`: инструкции выведены.
- `1`: неизвестный артефакт, неизвестное изменение, неизвестная схема, неподключённый пресет или отсутствует флаг `--change`. В каждом сообщении об ошибке приводится список допустимых значений. Команда `create` завершается с кодом 1, если корень OpenSpec не найден.

## openspec lifecycle

Просматривает [действия жизненного цикла](../customize/lifecycle-actions.md), настроенные в разделе `lifecycle:` файла `openspec/config.yaml`. У команды одна подкоманда.

### openspec lifecycle actions

Выводит настроенные действия по хукам. Ничего не запускает и не вызывает агента.

```bash
openspec lifecycle actions                                    # every hook with a trigger
openspec lifecycle actions --at change.apply.before           # one hook, with instructions
openspec lifecycle actions --at change.apply.before --json    # one hook, for skills and scripts
```

**Опции**

| Флаг | Действие |
|---|---|
| `--at <hook>` | Показать действия одного хука в порядке триггеров вместе с их инструкциями. Принимает встроенный хук или хук `custom.`. |
| `--json` | Вывести структурированный объект вместо текста. |
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |

**Вывод**

Без `--at` выводится каждый хук, у которого есть триггер, в порядке появления его первого триггера, а его действия нумеруются в порядке триггеров:

```text
Lifecycle actions (/Users/you/projects/my-app)

change.apply.before
  1. check-requirements (suggest): Check linked requirements before implementation
     Flag missing or conflicting requirements from the linked issue.

Show one hook with its instructions: openspec lifecycle actions --at <hook>
```

Если ничего не настроено, команда выводит `No lifecycle actions are configured.` и завершается с кодом 0. С `--json` она возвращает `root` и `hooks` — список `{ hook, actions }`.

С `--at` текстовая форма добавляет инструкции каждого действия в виде строк с `|`. Для допустимого хука без триггеров выводится `No lifecycle actions are configured for <hook>.` Форма JSON возвращает `hook`, `root` и `actions`:

```json
{
  "hook": "change.apply.before",
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  },
  "actions": [
    {
      "id": "check-requirements",
      "mode": "suggest",
      "title": "Check linked requirements before implementation",
      "description": "Flag missing or conflicting requirements from the linked issue.",
      "instructions": "Read the change's planning artifacts and its linked issue.\n..."
    }
  ]
}
```

В проекте, который подключает [пресеты](../customize/presets.md), действия каждого пресета следуют за действиями проекта под строкой `Preset:`:

```text
Preset: strict-tdd

change.apply.completed
  1. verify-tests (auto): Run the whole test suite
```

С `--json` список `presets` содержит `name` каждого пресета и его `hooks` (или `actions` при `--at`). Если действия пресета использовать нельзя, вместо них указывается `error`, а команда по-прежнему завершается с кодом 0.

`actions` равно `[]` для допустимого хука без триггеров. Действие без `title` возвращает в качестве заголовка свой id.

Недопустимое имя хука или невалидный блок `lifecycle:` приводят к выводу каждой проблемы и способа исправления:

```text
Error: lifecycle.triggers[1] sets 'policy', which is not supported yet. Remove it: triggers support 'mode' (suggest or auto) only.
Fix: Fix lifecycle: in /Users/you/projects/my-app/openspec/config.yaml, then check it with openspec lifecycle actions.
```

С `--json` при сбоях вместо `actions` возвращается список `status`. У каждой записи есть `code`. Ошибки хука используют `invalid_lifecycle_hook`, ошибки конфигурации — `invalid_lifecycle_config`. Ошибки выбора корня используют собственные коды, например `no_root_with_registered_stores`, когда локального корня нет, но есть зарегистрированные хранилища.

**Коды возврата**

- `0`: действия выведены, включая пустой список.
- `1`: недопустимое имя хука, невалидный блок `lifecycle:` или ошибка выбора корня.

## openspec templates

Выводит полные пути к шаблонам для артефактов схемы.

```bash
openspec templates          # default schema: spec-driven
openspec templates --json   # map of artifact ids to paths
```

**Опции**

| Флаг | Действие |
|---|---|
| `--schema <name>` | Схема для определения путей. По умолчанию: `spec-driven`. |
| `--json` | Вывести JSON-объект, сопоставляющий идентификаторы артефактов с путями к шаблонам. |

**Вывод**

```
Schema: spec-driven
Source: package

proposal:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/proposal.md
specs:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/spec.md
design:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/design.md
tasks:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/tasks.md
```

В `Source` указывается источник, откуда взята схема: `project` (`openspec/schemas/` в вашем проекте), `user` (глобальное переопределение) или `package` (встроена в CLI). Приоритет у `project` выше, чем у `user`, а у `user` — выше, чем у `package`.

```json
{
  "proposal": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/proposal.md",
    "source": "package"
  },
  "specs": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/spec.md",
    "source": "package"
  },
  "design": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/design.md",
    "source": "package"
  },
  "tasks": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/tasks.md",
    "source": "package"
  }
}
```

**Коды возврата**

- `0`: пути выведены.
- `1`: неизвестная схема. В сообщении об ошибке приводится список доступных схем.

## openspec schemas

Выводит список доступных схем процессов.

```bash
openspec schemas          # names, descriptions, artifact order
openspec schemas --json   # machine-readable, for agent use
```

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывод в формате JSON (для использования агентом). |

**Вывод**

```
Available schemas:

  spec-driven
    Default OpenSpec workflow - proposal → specs → design → tasks
    Artifacts: proposal → specs → design → tasks
```

Схемы из вашего проекта помечаются как `(project)`, а глобальные переопределения — как `(user override)`.

```json
[
  {
    "name": "spec-driven",
    "description": "Default OpenSpec workflow - proposal → specs → design → tasks",
    "artifacts": [
      "proposal",
      "specs",
      "design",
      "tasks"
    ],
    "source": "package"
  }
]
```

**Коды возврата**

- `0`: список схем выведен.
- `1`: не удалось прочитать список схем.

## openspec schema

Просматривает, создаёт форк или создаёт схему (экспериментально). Каждая подкоманда сначала выводит `Note: Schema commands are experimental and may change.` в stderr.

```bash
openspec schema which spec-driven          # where a schema resolves from
openspec schema fork spec-driven my-flow   # copy a schema into the project
openspec schema init my-schema             # create a schema from scratch
```

| Подкоманда | Что делает |
|---|---|
| `which` | Показать, откуда разрешается схема. |
| `validate` | Проверить структуру и шаблоны схемы. |
| `fork` | Скопировать существующую схему в проект для настройки. |
| `init` | Создать новую локальную схему проекта. |

Схемы разрешаются из трёх мест. Используется первое совпадение:

| Источник | Расположение |
|---|---|
| `project` | `openspec/schemas/` в текущем проекте. |
| `user` | `~/.local/share/openspec/schemas/` (учитываются `XDG_DATA_HOME` и `%LOCALAPPDATA%` в Windows). |
| `package` | Схемы, поставляемые с CLI. Здесь находится `spec-driven`. |

### openspec schema which

Показывает, какую копию схемы будет использовать CLI.

```bash
openspec schema which spec-driven
openspec schema which --all        # every schema, grouped by source
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Искомая схема. Обязателен, если не указан `--all`. Без обоих аргументов команда `which` завершается с кодом 1. |

**Опции**

| Флаг | Действие |
|---|---|
| `--all` | Вывести список всех схем с указанием источника их разрешения. |
| `--json` | Вывести результат разрешения в формате JSON. |

**Вывод**

```
Schema: spec-driven
Source: package
Path: /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven
```

Когда копия с более высоким приоритетом перекрывает другую, в разделе `Shadows:` перечисляются скрытые копии. С флагом `--json`:

```json
{
  "name": "my-flow",
  "source": "project",
  "path": "/Users/you/projects/my-app/openspec/schemas/my-flow",
  "shadows": []
}
```

При указании неизвестного имени команда завершается с кодом 1 и выводит список доступных схем.

### openspec schema validate

Проверяет структуру и шаблоны схемы.

```bash
openspec schema validate spec-driven   # one schema, from any source
openspec schema validate               # every project-local schema
```

Команда проверяет, что `schema.yaml` существует и корректно разбирается, что структура соответствует формату схемы, что файл шаблона каждого артефакта существует внутри каталога `templates/` схемы и что в графе зависимостей нет циклов или неизвестных ссылок, в том числе в `apply.requires`. Значение `apply.tracks`, которое не совпадает в точности со значением `generates` какого-либо артефакта, выводит строку `warning:`, но не приводит к ошибке валидации, поскольку в этом случае OpenSpec не может определить, к прогрессу какого артефакта относится этот файл.

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести структурированный отчёт вместо текста. |
| `--verbose` | Выводить каждый шаг валидации. |

**Вывод**

```
✓ Schema 'spec-driven' is valid
```

Если имя не указано, для каждой схемы проекта выводится одна строка под заголовком `Validation Results:`. При наличии ошибок в схеме выводится список проблем, и выполнение завершается с кодом 1:

```
✗ Schema 'my-schema' has errors:
  error: Template file 'tasks.md' not found for artifact 'tasks'
```

### openspec schema fork

Копирует существующую схему в проект, чтобы вы могли настроить её под себя.

```bash
openspec schema fork spec-driven my-flow
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `source` | Копируемая схема из любого расположения источника. |
| `name` | Имя для копии. В формате kebab-case (`my-workflow`). По умолчанию: `<source>-custom`. |

**Опции**

| Флаг | Действие |
|---|---|
| `--force` | Перезаписать существующую целевую схему. |
| `--json` | Вывести результат в формате JSON. |

**Вывод**

```
✔ Forked 'spec-driven' to 'my-flow'

Source: /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven (package)
Destination: /Users/you/projects/my-app/openspec/schemas/my-flow
```

Копия помещается в `openspec/schemas/`, а поле `name:` в её файле `schema.yaml` перезаписывается новым именем:

```
openspec/schemas/my-flow/
├── schema.yaml
└── templates/
    ├── design.md
    ├── proposal.md
    ├── spec.md
    └── tasks.md
```

Если целевой каталог уже существует, возникает ошибка, если только вы не передадите флаг `--force`. Копия, сохраняющая имя исходной схемы, перекрывает оригинал.

### openspec schema init

Создаёт новую локальную схему проекта со стартовыми шаблонами.

```bash
openspec schema init my-schema --description "Lightweight flow" --artifacts proposal,tasks
```

Если в интерактивном терминале не указаны `--description` и `--artifacts`, команда `init` запрашивает описание, список артефактов и нужно ли сделать схему используемой по умолчанию для проекта. Вне терминала используются значения по умолчанию, приведённые ниже.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Имя для новой схемы. В формате kebab-case (`my-workflow`). |

**Опции**

| Флаг | Действие |
|---|---|
| `--description <text>` | Описание схемы. По умолчанию: `Custom workflow schema for <name>`. |
| `--artifacts <list>` | Разделённый запятыми список идентификаторов артефактов из `proposal`, `specs`, `design`, `tasks`. По умолчанию: все четыре. |
| `--default` | Записывает `schema: <name>` в существующий файл `openspec/config.yaml` или `openspec/config.yml`. Создаёт `openspec/config.yaml`, если ни один из них не существует. Новые изменения используют эту схему. |
| `--no-default` | Пропустить запрос об установке схемы по умолчанию. |
| `--force` | Перезаписать существующую схему с таким же именем. |
| `--json` | Вывести результат в формате JSON. |

Создание схемы и обновление конфигурации через `--default` выполняются как одна операция. Если OpenSpec не может выполнить валидацию или записать конфигурацию, и конфигурация, и любая существующая схема остаются без изменений.

**Вывод**

```
✔ Created schema 'my-schema'

Schema created at: /Users/you/projects/my-app/openspec/schemas/my-schema

Artifacts: proposal, tasks
```

Структура на диске:

```
openspec/schemas/my-schema/
├── schema.yaml
└── templates/
    ├── proposal.md
    └── tasks.md
```

Файл `schema.yaml` связывает выбранные артефакты и их зависимости. Если включён `tasks`, также добавляется фаза `apply`, которая отслеживает `tasks.md`. Используйте эту схему с помощью команды `openspec new --schema my-schema`.

## openspec preset

Подключает [пресеты](../customize/presets.md) к проекту.

```bash
openspec preset add strict-tdd https://github.com/acme/openspec-presets   # link a preset
openspec preset update                                                    # move to the latest version
openspec preset extract strict-tdd ../openspec-presets                    # make a preset from your project
```

| Подкоманда | Что делает |
|---|---|
| `add <preset...> <repo-or-path>` | Подключить пресеты из репозитория или локальной папки. |
| `update [repo]` | Перевести подключённые пресеты на последний коммит их репозиториев. |
| `extract <preset> <path>` | Перенести настройку проекта в новый пресет. |

В репозитории, который выбирает хранилище через `store:`, эти команды изменяют конфигурацию хранилища.

### openspec preset add

Подключает пресеты в `openspec/config.yaml`.

```bash
openspec preset add strict-tdd lightweight-tdd https://github.com/acme/openspec-presets
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `preset` | Имя пресета. Укажите один или несколько. |
| `repo-or-path` | Коллекция пресетов: URL репозитория git или путь к папке на вашей машине. |

Репозиторий подключается на последнем коммите его ветки по умолчанию. Если проект уже подключает этот репозиторий, его коммит остаётся прежним. Чтобы подключить пресет, который новее этого коммита, сначала запустите [`openspec preset update`](#openspec-preset-update).

Папка подключается в том виде, в каком указан путь. Относительный путь сохраняется как путь к папке от папки, в которой лежит `config.yaml`, а абсолютный — как есть.

Если пресет уже подключён из локальной папки, добавление его из репозитория заменяет это подключение. В остальных случаях подключение второго пресета с тем же именем — ошибка.

**Вывод**

```
Linked strict-tdd, lightweight-tdd from https://github.com/acme/openspec-presets at 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e.
New changes now use the preset strict-tdd instead of the schema spec-driven.
```

**Коды возврата**

- `0`: пресеты подключены.
- `1`: пресет не удалось скачать или использовать либо его имя занято. `config.yaml` не меняется.

### openspec preset update

Переводит подключённые пресеты на последний коммит ветки по умолчанию их репозитория.

```bash
openspec preset update                                          # every linked repo
openspec preset update https://github.com/acme/openspec-presets # one repo
```

Пресеты, подключённые из локальной папки, остаются как есть. [`openspec update`](#openspec-update) пресеты не обновляет.

**Вывод**

Что изменилось в подключённых пресетах и их схемах, в формате Markdown. В заголовке названы только изменившиеся пресеты:

````
Updated https://github.com/acme/openspec-presets
from 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e
to b7d1f0c25e8a4936d0c1b2a3f4e5d6c7b8a90123

Changes to strict-tdd:

```diff
diff --git old/presets/strict-tdd.yaml new/presets/strict-tdd.yaml
index 0b9d9f4..0f1c7aa 100644
--- old/presets/strict-tdd.yaml
+++ new/presets/strict-tdd.yaml
@@ -2,4 +2,4 @@ schema: spec-driven
 
 rules:
   tasks:
-    - Write a failing test first
+    - Write a failing test before each implementation task
```
````

**Коды возврата**

- `0`: пресеты актуальны.
- `1`: репозиторий недоступен либо его последнюю версию пресета нельзя использовать. `config.yaml` не меняется.

### openspec preset extract

Переносит настройку проекта в новый пресет и подключает этот пресет.

```bash
openspec preset extract strict-tdd ../openspec-presets
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `preset` | Имя пресета в kebab-case. |
| `path` | Папка коллекции пресетов. OpenSpec создаёт её, если она не существует. |

| Часть настройки | Что происходит |
|---|---|
| `rules`, `operations`, `lifecycle` | Переносятся в пресет. |
| Схема по умолчанию | Переносится в коллекцию пресетов, если находится в `openspec/schemas/`, или копируется, если находится в общей папке вашей машины. |
| `context`, другие схемы | Остаются в проекте. |
| Изменения в работе | Те, что используют схему по умолчанию, переключаются на пресет. |

**Вывод**

```
Created the preset strict-tdd: /Users/you/openspec-presets/presets/strict-tdd.yaml
Changes that now use it: add-login

The preset is linked by its path, which works only on this machine. Once you push /Users/you/openspec-presets to a git repo, link it from there:
  openspec preset add strict-tdd <repo>
```

Изменения, которые не переключаются, теряют перенесённые настройки. OpenSpec перечисляет их в предупреждении.

**Коды возврата**

- `0`: пресет создан и подключён.
- `1`: имя пресета или схемы занято либо конфигурация проекта невалидна. Ничего не меняется.

## openspec store

Создаёт хранилища и управляет ими: это автономные репозитории OpenSpec, зарегистрированные на вашей машине.

```bash
openspec store setup team-context --path ~/openspec/team-context   # create and register
openspec store register ~/stores/design-system                     # register an existing checkout
openspec store list                                                # see what's registered
```

Записи о регистрации хранятся в локальном реестре машины: `~/.local/share/openspec/stores/registry.yaml` или `$XDG_DATA_HOME/openspec/stores/registry.yaml`, если задана переменная `XDG_DATA_HOME`. Каждая подкоманда принимает флаг `--json` для вывода структурированного отчёта вместо текста. Запуск `openspec store` с отсутствующей или неизвестной подкомандой завершается с кодом 1 и выводит список подкоманд.

| Подкоманда | Что делает |
|---|---|
| `setup [id]` | Создать каталог хранилища и зарегистрировать его. |
| `register [path]` | Зарегистрировать существующий каталог хранилища. |
| `unregister <id>` | Удалить запись о регистрации. Папка остаётся на диске. |
| `bind <path>` | Привязать чекаут хранилища к этому проекту. |
| `unbind` | Отвязать чекаут хранилища, не удаляя файлы. |
| `remove <id>` | Удалить запись о регистрации и удалить каталог. |
| `list` (псевдоним `ls`) | Вывести список зарегистрированных хранилищ. |
| `doctor [id]` | Проверить регистрацию, метаданные и состояние Git для зарегистрированных хранилищ. |

### openspec store setup

Создаёт каталог хранилища и регистрирует его.

```bash
openspec store setup team-context --path ~/openspec/team-context
```

В интерактивном терминале `setup` запрашивает недостающие имя и расположение, а также запрашивает подтверждение перед созданием чего-либо. Вне интерактивного терминала при отсутствии имени или флага `--path` команда завершается с кодом 1 и указывает флаг, который необходимо передать. Повторный запуск `setup` для уже зарегистрированного хранилища сообщает `Registry: already registered`.

Команда `setup` завершается с кодом 1 и ошибкой `store_setup_inside_git_repo`, когда путь `--path` находится внутри другого репозитория Git, поскольку инициализация хранилища в этом месте приведёт к вложению одного репозитория в другой. Флаг `--no-init-git` не создаёт репозиторий, поэтому он пропускает эту проверку. Используйте его, чтобы хранить хранилище в `~/openspec/<id>`, когда ваш домашний каталог сам является репозиторием Git (например, репозиторием с dotfiles).

**Аргументы**

| Аргумент | Описание |
|---|---|
| `id` | Имя хранилища. Оно становится идентификатором, который вы передаёте во флаг `--store`. |

**Опции**

| Флаг | Действие |
|---|---|
| `--path <path>` | Каталог, в котором должно находиться хранилище (`~` раскрывается). |
| `--init-git` | Инициализировать репозиторий Git с начальным коммитом. По умолчанию. |
| `--no-init-git` | Пропустить все действия Git: без инициализации и без начального коммита. |
| `--remote <url>` | Канонический источник клонирования, записываемый в `store.yaml`. |

**Вывод**

```
Store ready: team-context
Location: /Users/you/stores/team-context
OpenSpec root: ready
Registry: registered

Next: run normal OpenSpec commands against this store, for example:
  openspec new change <change-id> --store team-context
Share this store by committing and pushing it like any Git repo.
```

Флаг `--json` сообщает, что было создано и где зарегистрировано:

```json
{
  "store": {
    "id": "design-system",
    "root": "/Users/you/stores/design-system",
    "metadata_path": "/Users/you/stores/design-system/.openspec-store/store.yaml"
  },
  "registry": {
    "path": "/Users/you/.local/share/openspec/stores/registry.yaml",
    "registered": true,
    "already_registered": false
  },
  "git": {
    "is_repository": true,
    "initialized": true,
    "committed": true
  },
  "created_files": [
    "openspec/",
    "openspec/specs/",
    "openspec/changes/",
    "openspec/changes/archive/",
    "openspec/config.yaml",
    "openspec/specs/.gitkeep",
    "openspec/changes/archive/.gitkeep",
    ".openspec-store/store.yaml"
  ],
  "status": []
}
```

### openspec store register

Регистрирует существующий каталог хранилища, например клонированное хранилище коллеги.

```bash
openspec store register ~/stores/design-system
```

Папка должна содержать исправный корень `openspec/`. При наличии `.openspec-store/store.yaml` команда `register` повторно использует записанный идентификатор. При его отсутствии `register` запрашивает подтверждение перед созданием этих метаданных. Вне интерактивного терминала передайте вместо этого флаг `--yes`. На машине можно зарегистрировать одну рабочую копию на каждый идентификатор хранилища. Попытка зарегистрировать второй путь под тем же идентификатором или тот же путь под вторым идентификатором завершается с кодом 1.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `path` | Папка хранилища для регистрации (`~` раскрывается). Обязателен. |

**Опции**

| Флаг | Действие |
|---|---|
| `--id <id>` | Идентификатор хранилища. По умолчанию берётся из метаданных или имени каталога. |
| `--yes` | Подтвердить создание идентификационных метаданных хранилища для исправного корня OpenSpec. |

**Вывод**

```
Store registered: design-system
Location: /Users/you/stores/design-system
OpenSpec root: ready
Registry: registered
```

Флаг `--json` выводит документ такой же структуры, как и `store setup --json`.

### openspec store unregister

Удаляет запись о регистрации. Папка остаётся на диске.

```bash
openspec store unregister design-system
```

```
Unregistered store: design-system
Files kept at: /Users/you/stores/design-system
```

### openspec store bind

Записывает, какой чекаут хранилища использует каталог этого проекта.

```bash
openspec store bind openspec/.local/team-plans
```

Файл `openspec/config.yaml` проекта должен объявлять хранилище с [`checkout: dedicated`](configuration/config-yaml.md#store). Запускайте команду из корня проекта или любой его подпапки.

**Аргументы**

| Аргумент | Значение |
|---|---|
| `path` | Чекаут объявленного хранилища. Относительный путь разрешается от текущего каталога. |

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести результат в формате JSON. |

Привязка сохраняется локально в `openspec/.local/store-checkout.yaml`.

**Вывод**

```
Bound store 'team-plans' for /Users/you/work/web-app to /Users/you/work/web-app/openspec/.local/team-plans
Binding file: /Users/you/work/web-app/openspec/.local/store-checkout.yaml
```

```json
{
  "store": "team-plans",
  "project": "/Users/you/work/web-app",
  "path": "/Users/you/work/web-app/openspec/.local/team-plans",
  "binding": "/Users/you/work/web-app/openspec/.local/store-checkout.yaml",
  "changed": true,
  "status": []
}
```

Повторная привязка того же пути завершается с кодом 0 и `"changed": false`.

**Сбои**

Каждый сбой завершается с кодом 1 и не записывает привязку.

| Код | Причина |
|---|---|
| `store_bind_no_project` | Выше текущего каталога нет проекта с `openspec/`. |
| `store_bind_not_dedicated` | Проект не объявляет хранилище с `checkout: dedicated`. |
| `store_bind_not_a_pointer_project` | В проекте есть собственные папки `specs/` или `changes/`. |
| `store_bind_not_a_checkout` | `path` не существует или не является работоспособным корнем OpenSpec, у которого `.openspec-store/store.yaml` называет объявленное хранилище. |
| `store_bind_registered_checkout` | `path` — это зарегистрированный чекаут хранилища. |
| `store_bind_already_bound` | У проекта уже есть привязка к другому пути или привязка, которую не удаётся прочитать. Сначала запустите `openspec store unbind`. |
| `store_checkout_project_mismatch` | Команда запущена в чекауте Git, вложенном в проект. |

### openspec store unbind

Отвязывает чекаут хранилища от этого проекта, не удаляя файлы.

```bash
openspec store unbind
```

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести результат в формате JSON. |

**Вывод**

```
Removed the store checkout binding for /Users/you/work/web-app. The checkout at /Users/you/work/web-app/openspec/.local/team-plans was not deleted.
```

```json
{
  "project": "/Users/you/work/web-app",
  "path": "/Users/you/work/web-app/openspec/.local/team-plans",
  "removed": true,
  "status": []
}
```

Если привязки нет, команда завершается с кодом 0 и выводит `No store checkout binding for <project>.`

### openspec store remove

Удаляет запись о регистрации и удаляет каталог.

```bash
openspec store remove design-system --yes
```

В интерактивном режиме `remove` запрашивает подтверждение перед удалением. С флагом `--json` или вне интерактивного терминала для удаления требуется флаг `--yes`:

```
Error: Pass --yes to delete store files non-interactively.
Fix: openspec store remove design-system --yes
```

Команда `remove` завершается с кодом 1 и ничего не удаляет, если в каталоге отсутствуют соответствующие метаданные хранилища или если она содержит другое зарегистрированное хранилище (например, хранилище, подключённое как подмодуль Git). В этом случае возникает ошибка `store_remove_contains_registered_store`: сначала запустите `openspec store unregister <nested-id>` или выполните `openspec store unregister <id>`, чтобы отменить регистрацию хранилища без удаления файлов.

**Опции**

| Флаг | Действие |
|---|---|
| `--yes` | Подтвердить удаление локального каталога хранилища. |

**Вывод**

```
Removed store: design-system
Deleted: /Users/you/stores/design-system
```

### openspec store list

Выводит список зарегистрированных хранилищ. Псевдоним — `ls`.

```bash
openspec store list
```

```
OpenSpec stores (2)

ID              Location
design-system   /Users/you/stores/design-system
team-context    /Users/you/stores/team-context
```

Если ничего не зарегистрировано, `list` выводит `No stores registered.`, а также команды `setup` и `register`, которые следует запустить далее.

### openspec store doctor

Проверяет регистрацию, метаданные и состояние Git для зарегистрированных хранилищ.

```bash
openspec store doctor                # every registered store
openspec store doctor team-context  # one store
```

**Вывод**

```
Store doctor

team-context
  Location: /Users/you/stores/team-context
  OpenSpec root: ok
  Metadata: ok
  Git: repository detected (commits: yes, uncommitted changes: no, remote: none)
  Issues: none
```

**Коды возврата**

- `0`: отчёт выведен, даже если хранилище сообщает о проблемах.
- `1`: не удалось сформировать отчёт (например, указан неизвестный идентификатор хранилища).

## openspec doctor

Сообщает о состоянии связей для разрешённого корня OpenSpec.

```bash
openspec doctor                       # nearest openspec/ root above your cwd
openspec doctor --store team-context  # a registered store as the root
```

Команда `doctor` работает только в режиме чтения: она никогда не клонирует, не синхронизирует и не исправляет. Она сообщает, исправен ли корень и разрешается ли на этой машине каждая ссылка, объявленная в `openspec/config.yaml`. При отсутствии корня выше вашего текущего рабочего каталога (cwd) и без флага `--store` команда завершается с кодом 1 и перечисляет ваши зарегистрированные хранилища.

**Опции**

| Флаг | Действие |
|---|---|
| `--store <id>` | Использовать зарегистрированное хранилище в качестве корня OpenSpec вместо текущего проекта. |
| `--json` | Вывести отчёт о состоянии в формате JSON. |

**Вывод**

```
Doctor

Root
  Location: /Users/you/projects/my-app
  OpenSpec root: ok

References
  - team-context: ok (/Users/you/stores/team-context)
```

С флагом `--store` корнем является хранилище, и в отчёт добавляется строка хранилища:

```
Using OpenSpec root: team-context (/Users/you/stores/team-context)
Doctor

Root
  Location: /Users/you/stores/team-context
  OpenSpec root: ok
  Store: team-context (metadata ok)

References
  (none declared)
```

```json
{
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest",
    "healthy": true,
    "status": []
  },
  "store": null,
  "references": [
    {
      "store_id": "team-context",
      "root": "/Users/you/stores/team-context",
      "status": []
    }
  ],
  "status": []
}
```

В проекте с [выделенным чекаутом хранилища](../multi-repo/stores.md#using-stores-with-git-worktrees) `doctor` показывает чекаут и файл привязки. В `root` в JSON добавляется `binding`:

```
Root
  Location: /Users/you/work/web-app/openspec/.local/team-plans
  OpenSpec root: ok
  Store: team-plans (metadata ok)
  Bound checkout: /Users/you/work/web-app/openspec/.local/team-plans
  Binding file: /Users/you/work/web-app/openspec/.local/store-checkout.yaml
```

**Коды возврата**

- `0`: отчёт выведен, в том числе когда в нём перечислены проблемы.
- `1`: корень не разрешён (нет `openspec/` выше вашего текущего рабочего каталога и не указан `--store`), указан неизвестный идентификатор в `--store` либо у выделенного проекта нет пригодной привязки.

## openspec context

Выводит рабочий контекст для определённого корня OpenSpec: сам корень и каждое связанное хранилище, объявленное в `openspec/config.yaml`, вместе с командой получения данных.

```bash
openspec context                       # nearest openspec/ root above your cwd
openspec context --store team-context  # a registered store as the root
openspec context --json                # agent brief
```

Ссылки, которые не удаётся разрешить на этой машине, попадают в раздел `Not available on this machine` вместе со способом исправления для каждой из них.

**Опции**

| Флаг | Действие |
|---|---|
| `--store <id>` | Использовать зарегистрированное хранилище как корень OpenSpec вместо текущего проекта. |
| `--json` | Вывести сводку для агента в формате JSON. |
| `--code-workspace <path>` | Дополнительно записать файл рабочей области VS Code для этого набора. |
| `--force` | Перезаписать существующий файл `--code-workspace`. |

**Вывод**

```
Working context for my-app (/Users/you/projects/my-app)

OpenSpec root
  my-app  /Users/you/projects/my-app

Referenced stores
  team-context  /Users/you/stores/team-context
    Fetch: openspec show <spec-id> --type spec --store team-context
```

С флагом `--store` хранилище само становится всем набором:

```
Using OpenSpec root: team-context (/Users/you/stores/team-context)
Working context for team-context (/Users/you/stores/team-context)

OpenSpec root
  team-context  /Users/you/stores/team-context

No references declared; the working set is this root alone.
```

```json
{
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest",
    "role": "openspec_root"
  },
  "members": [
    {
      "role": "referenced_store",
      "id": "team-context",
      "path": "/Users/you/stores/team-context",
      "fetch": "openspec show <spec-id> --type spec --store team-context",
      "status": []
    }
  ],
  "status": []
}
```

**Запись файла рабочей области**

Флаг `--code-workspace` записывает файл рабочей области VS Code по указанному пути: один каталог для корня и по одному каталогу `ref:<id>` для каждого доступного связанного хранилища. Недоступные ссылки пропускаются и перечисляются в итоговой строке: `Wrote /Users/you/projects/my-app/openspec.code-workspace (2 folders)`. Итоговая строка выводится в stderr, поэтому при `--json` в stdout остаётся один документ JSON. Если файл уже существует, команда завершается с кодом 1, если не передан флаг `--force`.

```json
{
  "folders": [
    {
      "name": "my-app",
      "path": "/Users/you/projects/my-app"
    },
    {
      "name": "ref:team-context",
      "path": "/Users/you/stores/team-context"
    }
  ]
}
```

**Коды возврата**

- `0`: отчёт выведен.
- `1`: корень не определён (нет `openspec/` выше текущего каталога и не указан `--store`) либо запись `--code-workspace` отклонена.

## openspec workset

Формирует, хранит и открывает персональные рабочие наборы. Рабочий набор (workset) — это сохранённый именованный список папок, с которыми вы работаете одновременно.

```bash
openspec workset create checkout --member ~/projects/checkout-api --member web=~/projects/checkout-web
openspec workset list
openspec workset remove checkout --yes
```

| Подкоманда | Описание |
|---|---|
| `create [name]` | Сформировать и сохранить именованный рабочий набор из выбранных папок. |
| `list`, `ls` | Показать сохранённые рабочие наборы и их участников. |
| `open <name>` | Открыть сохранённый рабочий набор в вашем инструменте (окне редактора или сессии агента). |
| `remove <name>` | Удалить сохранённый рабочий набор (каталоги участников не затрагиваются). |

Рабочий набор полностью локален:

- Его состояние хранится в одном каталоге: `~/.local/share/openspec/worksets/` (`$XDG_DATA_HOME/openspec/worksets/`, если переменная задана; `%LOCALAPPDATA%\openspec\worksets\` в Windows).
- В каталоги участников ничего не записывается, ничего не коммитится и не публикуется.
- Удаление этого каталога стирает все следы.

### openspec workset create

Сохраняет именованный рабочий набор папок.

```bash
openspec workset create checkout \
  --member ~/projects/checkout-api \
  --member web=~/projects/checkout-web
```

В интерактивном терминале подкоманда `create` запрашивает всё, что не передано флагами: имя, каталоги по одному, инструмент, а затем предлагает сразу открыть рабочий набор. Вне интерактивного терминала отсутствие имени или участника считается ошибкой. Уже сохранённое имя всегда вызывает ошибку — сначала удалите существующий набор.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Имя рабочего набора. Формат kebab-case: строчные буквы, цифры, одиночные дефисы. Обязателен вне интерактивного терминала. |

**Опции**

| Флаг | Действие |
|---|---|
| `--member <member>` | Каталог участника в формате `<path>` или `<name>=<path>`, можно указывать несколько раз. Первый каталог становится основным. Путь должен указывать на существующий каталог, а метка по умолчанию совпадает с собственным именем каталога. |
| `--tool <id>` | Предпочитаемый инструмент для открытия этого рабочего набора. Встроенные идентификаторы: `code` (VS Code), `cursor` (Cursor). Идентификаторы `claude` и `codex` временно отключены. |
| `--json` | Вывести сохранённый рабочий набор в формате JSON. |

**Вывод**

```
Saved workset 'checkout' (2 members) to your machine.
Open it any time with: openspec workset open checkout
```

### openspec workset list

Показывает сохранённые рабочие наборы с их участниками, отсортированные по имени.

```bash
openspec workset list   # alias: ls
```

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести рабочие наборы в формате JSON. |

**Вывод**

По одному блоку на рабочий набор: имя, его инструмент (если задан), затем по одной строке `name  path` на каждого участника. Если ничего не сохранено, выводится `No worksets saved. Create one with: openspec workset create`.

```
checkout
  checkout-api  /Users/you/projects/checkout-api
  web           /Users/you/projects/checkout-web
checkout-tool  (opens in VS Code)
  checkout-api  /Users/you/projects/checkout-api
```

С флагом `--json`:

```json
{
  "worksets": [
    {
      "name": "checkout",
      "members": [
        {
          "name": "checkout-api",
          "path": "/Users/you/projects/checkout-api"
        },
        {
          "name": "web",
          "path": "/Users/you/projects/checkout-web"
        }
      ]
    }
  ],
  "status": []
}
```

### openspec workset open

Открывает сохранённый рабочий набор в вашем инструменте. Инструменты-редакторы (`code`, `cursor`) получают сгенерированный файл `.code-workspace`: открывается окно, и команда завершает работу. CLI-инструменты агентов (`claude`, `codex`) перехватывали бы текущий терминал со всеми подключёнными участниками. Они временно отключены, пока этот процесс перерабатывается, поэтому сейчас рабочие наборы открываются в IDE.

```bash
openspec workset open checkout                # saved tool, or a prompt
openspec workset open checkout --tool cursor  # this tool just this once
```

**Аргументы**

| Аргумент | Описание |
|---|---|
| `name` | Рабочий набор, который нужно открыть. |

**Опции**

| Флаг | Действие |
|---|---|
| `--tool <id>` | Открыть этим инструментом только один раз. |

Если не указан флаг `--tool` и нет сохранённого инструмента, `open` предложит выбрать один из установленных инструментов. Вне интерактивного терминала команда завершится с кодом 1.

- Если каталог участника больше не существует, он пропускается с предупреждением. Если отсутствует основной каталог, основным для этого запуска становится следующий существующий каталог участника. Если не существует ни одного каталога участника, открытие завершается ошибкой.
- Флаг `--json` отклоняется: `open` передаёт терминал инструменту и не поддерживает режим JSON.
- При сбое запуска сообщение об ошибке завершается данными для ручного открытия: путём к файлу рабочей области и списком участников.

**Коды возврата**

- Повторяет код инструмента: команда завершается с собственным кодом возврата инструмента, а сигнал преобразуется в `128+n` (`130` после Ctrl-C).
- `1`: неизвестный рабочий набор, нет доступных папок участников или нет подходящего инструмента.

### openspec workset remove

Удаляет сохранённый рабочий набор и сгенерированный для него файл `.code-workspace`. Папки участников никогда не затрагиваются.

```bash
openspec workset remove checkout --yes
```

В интерактивном терминале `remove` показывает рабочий набор и запрашивает подтверждение. При использовании `--json` или вне терминала требуется флаг `--yes`, без него команда завершается с кодом 1.

**Опции**

| Флаг | Действие |
|---|---|
| `--yes` | Подтвердить удаление без интерактивного запроса. |
| `--json` | Вывести результат удаления в формате JSON. |

**Вывод**

```
Removed workset 'checkout'. Member folders were not touched.
```

## openspec version

Сообщает текущую версию запущенного OpenSpec и способ установки этой копии.

```bash
openspec version                 # local version and install details
openspec version --json          # structured local report
openspec version --check         # also check for an update
openspec version --check --json  # structured local and update report
```

Без флага `--check` эта команда работает локально и не выполняет сетевых запросов. Она работает и вне проекта OpenSpec. Существующий флаг `openspec --version` остаётся самой короткой формой и выводит только номер версии.

**Опции**

| Флаг | Действие |
|---|---|
| `--json` | Вывести один версионированный документ JSON вместо текста. |
| `--check` | Проверить наличие более нового релиза. Установки через npm, проектные и из исходников обращаются к настроенному реестру npm. Автономная установка обращается к релизам GitHub (см. ниже). |

**Вывод**

Для глобальной установки через npm:

```text
OpenSpec 1.13.2 (npm, global)
```

Область установки (`scope`) может принимать значения: `global`, `project`, `temporary` (для временного запуска, например через npx), `source` (для локальной рабочей копии репозитория) или `standalone` (для [автономной установки](../start/installation.md#install)). OpenSpec опускает детали, которые не может определить точно, вместо того чтобы строить предположения.

Флаг `--json` сохраняет неизвестные детали в виде явных значений `null`:

```json
{
  "schemaVersion": 1,
  "version": "1.13.2",
  "install": {
    "location": "/opt/homebrew/lib/node_modules/@fission-ai/openspec",
    "packageManager": "npm",
    "scope": "global"
  }
}
```

С флагом `--check` при наличии обновления добавляется последняя версия и команда обновления, если OpenSpec может определить безопасную команду для данного типа установки:

```text
OpenSpec 1.13.2 (npm, global)
Update available: 1.14.0
  npm install -g @fission-ai/openspec@latest
```

```json
{
  "schemaVersion": 1,
  "version": "1.13.2",
  "install": {
    "location": "/opt/homebrew/lib/node_modules/@fission-ai/openspec",
    "packageManager": "npm",
    "scope": "global"
  },
  "update": {
    "status": "available",
    "latest": "1.14.0",
    "command": "npm install -g @fission-ai/openspec@latest",
    "canSelfUpgrade": true
  }
}
```

Значения статуса обновления:

| Статус | Значение |
|---|---|
| `available` | Можно установить безопасную версию новее запущенной. |
| `current` | Проверка завершена, более новой версии не найдено. |
| `disabled` | Задана переменная `OPENSPEC_NO_UPDATE_CHECK` или (только для установок через npm) отклонено переопределение реестра. Поле `latest` равно `null`. |
| `offline` | Реестр или GitHub недоступен, отказал в запросе (например, из-за лимита запросов) или вернул непригодный ответ. Поле `latest` равно `null`. |

Для автономной установки командой обновления является `openspec install`, а проверка соответствует тому, что эта команда может получить: самый новый стабильный релиз на GitHub с приложенным файлом `SHA256SUMS`. Релиз, опубликованный несколько минут назад, файлы которого ещё не приложены, не предлагается. Настройки реестра npm на эту проверку не влияют.

Поскольку `--check` — явный запрос, он выполняется даже при отключённой телеметрии (`DO_NOT_TRACK`, `OPENSPEC_TELEMETRY=0`, `telemetry.enabled: false`) и в CI. Отключают его только `OPENSPEC_NO_UPDATE_CHECK` или, для установок через npm, отклонённое переопределение реестра без HTTPS. Фоновая проверка в `openspec update` по-прежнему остаётся отключённой для всех перечисленных случаев. При отключённой проверке или отсутствии сети команда всё равно завершается с кодом 0, так как сведения о доступности обновлений носят справочный характер. Эта команда никогда сама не обновляет OpenSpec; поле `canSelfUpgrade` лишь сообщает, может ли существующая команда `openspec update` безопасно обновить эту копию.

**Коды возврата**

- `0`: локальный отчёт выведен, включая случаи отключённой или недоступной по сети проверки обновлений.
- `1`: неверный синтаксис команды, например неподдерживаемая опция `--upgrade`.

## openspec install

Устанавливает автономный `openspec`. Запустите эту команду из копии, установленной через npm или Homebrew, чтобы перейти на автономную версию, или из автономной версии, чтобы обновить её на месте.

```bash
openspec install          # newest release
openspec install 1.15.0   # a specific release
```

Команда запускает [скрипт установки](../start/installation.md#install), который выбирает самый новый релиз со всеми прикреплёнными файлами, находит файл для вашей архитектуры и проверяет его по `SHA256SUMS` этого релиза:

- **Из пакетного менеджера**: устанавливает файл в `~/.local/bin` (в Windows: `%LOCALAPPDATA%\Programs\openspec`) и выводит команду для удаления старой копии, например `npm uninstall -g @fission-ai/openspec`. Сама команда старую копию не удаляет.
- **Из автономной установки**: заменяет запущенный файл на месте под его собственным именем.

После этого команда сообщает, какая копия `openspec` теперь запускается, поскольку копия из пакетного менеджера, расположенная раньше в вашем PATH, продолжит запускаться, пока вы её не удалите.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `version` | Релиз для установки, например `1.15.0`. Необязателен; по умолчанию выбирается последний. |

Переменные `OPENSPEC_INSTALL_DIR` и `OPENSPEC_INSTALL_NAME` позволяют выбрать другой каталог или имя файла.

**Коды возврата**

- `0`: установлено.
- `1`: указанная версия не является версией релиза, либо произошёл сбой загрузки или установки. Ваша текущая копия остаётся без изменений.

## openspec feedback

Отправляет обратную связь об OpenSpec.

```bash
openspec feedback "Validate output is hard to scan"
openspec feedback "Archive fails on Windows" --body "Steps: init, propose, archive. Error: EPERM."
```

CLI создаёт задачу (issue) на GitHub в репозитории `Fission-AI/OpenSpec` через ваш CLI `gh`. Заголовок получает вид `Feedback: <message>`. Тело задачи использует заголовки формы отчёта об ошибке: ваше сообщение помещается в раздел `What happened`, текст из `--body` — в `Details`, а раздел `Minimal steps to reproduce` просит вас добавить шаги воспроизведения, так как CLI не может заполнить их сам. В нижний колонтитул добавляются версия CLI, платформа и метка времени. Задача получает метку `feedback`. Если в репозитории нет такой метки, CLI повторяет попытку без неё и сообщает об этом.

**Аргументы**

| Аргумент | Описание |
|---|---|
| `message` | Краткое описание в одну строку. Становится заголовком задачи. Обязателен. |

**Опции**

| Флаг | Действие |
|---|---|
| `--body <text>` | Подробное описание, добавляемое в тело задачи. |

**Вывод**

При успешной отправке:

```
✓ Feedback submitted successfully!
Issue URL: https://github.com/Fission-AI/OpenSpec/issues/1234
```

Если `gh` не установлен или в нём не выполнен вход, ничего не отправляется. CLI выводит отформатированный отзыв между маркерами `--- FORMATTED FEEDBACK ---`, а затем ссылку, которая открывает форму отчёта об ошибке с уже заполненными полями: заголовком, описанием произошедшего (ваше сообщение и текст из `--body`), версией CLI и окружением (платформа и версия Node). Остальную часть формы вы заполняете в браузере. Если вход в `gh` не выполнен, дополнительно выводится подсказка `To auto-submit in the future: gh auth login`.

**Коды возврата**

- `0`: задача создана или сработал резервный вариант для ручной отправки (нет `gh` или не выполнен вход в `gh`).
- `1`: сообщение не указано.
- Собственный код `gh`: сбой `gh` после аутентификации (проблемы с сетью, превышение лимита запросов, отключённые задачи). Перед завершением CLI повторно выводит ваш отзыв и URL для ручной отправки.

## openspec completion

Устанавливает или генерирует скрипты автодополнения для оболочки.

```bash
openspec completion install        # detect your shell, install, wire up config
openspec completion generate zsh   # print the script to stdout
```

Поддерживаемые оболочки: `zsh`, `bash`, `fish`, `powershell`. Каждая подкоманда принимает необязательный аргумент с именем оболочки. Если его опустить, CLI определит вашу оболочку по переменным окружения.

| Подкоманда | Действие |
|---|---|
| `generate [shell]` | Вывести скрипт автодополнения в stdout. |
| `install [shell]` | Записать скрипт и настроить стартовый файл вашей оболочки. |
| `uninstall [shell]` | Удалить скрипт и блок конфигурации. |

При установке через Nix автодополнение уже настроено: пакет flake поставляет скрипты для Bash, Fish и Zsh в стандартные каталоги, поэтому команда `install` не требуется ([Установка](../start/installation.md#nix)).

### openspec completion generate

Выводит скрипт в консоль и ничего не записывает на диск.

```
#compdef openspec

# Zsh completion script for OpenSpec CLI
# Auto-generated - do not edit manually

_openspec() {
  local context state line
  typeset -A opt_args
...
```

### openspec completion install

Записывает скрипт и редактирует конфигурационный файл вашей оболочки. Изменения конфигурации помещаются между маркерами `# OPENSPEC:START` и `# OPENSPEC:END`. Если скрипт уже существует, сначала создаётся его резервная копия (файл с суффиксом `.backup-<timestamp>`).

| Оболочка | Расположение скрипта | Изменяемый файл конфигурации |
|---|---|---|
| zsh | `~/.zsh/completions/_openspec` | `$ZDOTDIR/.zshrc`, если `ZDOTDIR` — абсолютный путь, иначе `~/.zshrc` |
| bash | `~/.local/share/bash-completion/completions/openspec` | `~/.bashrc` |
| fish | `~/.config/fish/completions/openspec.fish` | Нет: fish загружает его автоматически. |
| powershell | `OpenSpecCompletion.ps1` рядом с вашим профилем | `$PROFILE` |

Если установлен Oh My Zsh, скрипт сохраняется в `$ZSH_CUSTOM/completions/_openspec` (по умолчанию `~/.oh-my-zsh/custom/completions/_openspec`).

Относительный путь в `ZDOTDIR` или путь с префиксом `~` игнорируется — вместо него редактируется `~/.zshrc`. Повторный запуск установки, когда скрипт уже актуален, всё равно добавляет блок в тот файл `.zshrc`, который читает zsh.

**Опции**

| Флаг | Описание |
|---|---|
| `--verbose` | Дополнительно вывести путь установки, путь к резервной копии (если создавалась) и имя изменённого файла конфигурации. |

**Вывод**

```
✓ Completion script installed and .zshrc configured successfully

Restart your shell or run: exec zsh
```

### openspec completion uninstall

Удаляет скрипт и отмеченный маркерами блок конфигурации. Перед изменением конфигурационного файла запрашивает подтверждение (по умолчанию: No).

Для zsh команда очищает тот файл `.zshrc`, который редактирует установка, а также `~/.zshrc`, если более старая установка оставила там блок при заданном `ZDOTDIR`. Если блок не удаётся удалить, команда удаления указывает имя файла и завершается с кодом 1.

**Опции**

| Флаг | Описание |
|---|---|
| `-y, --yes` | Пропустить промпты подтверждения. |

**Вывод**

```
✓ Completion script removed from /Users/you/.zsh/completions/_openspec. Removed OpenSpec configuration from ~/.zshrc
```

**Коды возврата**

- `0`: скрипт сгенерирован, установлен или удалён. Отменённое удаление также возвращает код 0.
- `1`: оболочка не поддерживается или не определена, либо произошла ошибка на этапе установки или удаления.

## openspec change

Устаревшая форма для команд `show`, `list` и `validate`. При каждом запуске выводится предупреждение с указанием на команды, начинающиеся с глагола, после чего выполнение продолжается:

```
Warning: The "openspec change ..." commands are deprecated. Prefer verb-first commands (e.g., "openspec list", "openspec validate --changes").
Warning: "openspec change list" is deprecated. Use "openspec list".
add-rate-limit
```

| Устаревшая команда | Используйте вместо неё |
|---|---|
| `openspec change show <name>` | `openspec show <name>` |
| `openspec change list` | `openspec list` |
| `openspec change validate <name>` | `openspec validate <name>` (все изменения: `openspec validate --changes`) |

Флаги описаны в разделах соответствующих команд, начинающихся с глагола.

## openspec spec

Устаревшая форма для команд `show`, `list` и `validate`. При каждом запуске выводится предупреждение с указанием на команды, начинающиеся с глагола, после чего выполнение продолжается:

```
Warning: The "openspec spec ..." commands are deprecated. Prefer verb-first commands (e.g., "openspec show", "openspec validate --specs").
api
```

| Устаревшая команда | Используйте вместо неё |
|---|---|
| `openspec spec show <id>` | `openspec show <id>` |
| `openspec spec list` | `openspec list --specs` |
| `openspec spec validate <id>` | `openspec validate <id>` (все спецификации: `openspec validate --specs`) |

Флаги описаны в разделах соответствующих команд, начинающихся с глагола.
