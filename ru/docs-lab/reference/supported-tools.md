# Поддерживаемые инструменты

> Какие ИИ-инструменты для программирования поддерживает OpenSpec и как вызывать навыки каждого из них.

Каждый инструмент в матрице запускает одни и те же процессы OpenSpec, установленные как навыки. Более ранние версии также записывали файлы команд. О том, что происходит с ними, рассказано в разделе [Обновление до 2.0](../help/upgrade-to-2.md).

## Куда попадают навыки

Новые проекты по умолчанию используют навыки на уровне компьютера. С параметром `--scope project` установщик записывает навыки в `.agents/skills/`, а инструментам, которым нужна собственная папка, даёт ссылку или копию каждого навыка.

Проект, настроенный для Claude Code, Cursor и Codex:

```
my-project/
├── .agents/skills/
│   ├── .openspec-target           the tools set up here, one per line
│   └── openspec-propose/SKILL.md  the one copy every tool reads
└── .claude/
    └── skills/openspec-propose    link to ../../.agents/skills/openspec-propose
```

Cursor и Codex сами читают `.agents/skills/`, поэтому им больше ничего не нужно.

Установка в проект не изменяет `skills-lock.json`.

По `.openspec-target` команда `openspec update` определяет, какие инструменты настроены и что принадлежит OpenSpec. Каждая строка имеет один из видов:

| Строка | Значение |
|---|---|
| `<tool>` | Инструмент, настроенный в этом проекте, например `cursor`. |
| `<tool> own-files` | OpenSpec дал инструменту ссылки в его собственной папке, например `claude own-files`. Удалите эту папку, и `update` удалит инструмент. |

Пакет `skills` от Vercel помещает навыки в папки, которые читает каждый агент. При установке в проект на Windows используются копии. Выполните `openspec init --help`, чтобы увидеть полный список, включая такие инструменты, как AiderDesk (`aider-desk`). Существующие идентификаторы OpenSpec по-прежнему работают: используйте `claude` для Claude Code и `windsurf` для Devin Desktop.

При глобальной области инструменты используют общую папку `~/.agents/skills/` или читают навыки из собственной глобальной папки. Eve и PromptScript требуют области проекта.

Для инструмента, которого нет в списке установщика, используйте `--tools agents` или существующий идентификатор OpenSpec для этого инструмента. Veai читает универсальную папку в любой области. GigaCode документирует папку проекта. Для EasyCode сохраните работающие ссылки на отдельные навыки или [свяжите навыки](#link-another-tool) с его собственной папкой.

## Матрица поддержки

Вызовы показаны для процесса применения. Каждый процесс имеет ту же форму. Идентификатор передаётся в `openspec init --tools <id>`, чтобы пропустить меню выбора ([CLI](cli.md)).

| Инструмент | `--tools` id | Навыки | Вызов навыка |
|---|---|---|---|
| Amp | `amp` | `.agents/skills/` | `/openspec-apply-change` |
| Antigravity | `antigravity` | `.agents/skills/` | `/openspec-apply-change` |
| AtomCode | `atomcode` | `.agents/skills/` | `/openspec-apply-change` |
| Auggie (Augment CLI) | `auggie` | `.agents/skills/` (также в `.augment/skills/`) | `/openspec-apply-change` |
| IBM Bob | `bob` | `.agents/skills/` (также в `.bob/skills/`) | `/openspec-apply-change` |
| Claude Code | `claude` | `.agents/skills/` (также в `.claude/skills/`) | `/openspec-apply-change` |
| Cline | `cline` | `.agents/skills/` | `/openspec-apply-change` |
| CodeArts | `codeartsagent` | `.agents/skills/` (также в `.codeartsdoer/skills/`) | `/openspec-apply-change` |
| CodeBuddy Code (CLI) | `codebuddy` | `.agents/skills/` (также в `.codebuddy/skills/`) | `/openspec-apply-change` |
| Code Studio | `codestudio` | `.agents/skills/` (также в `.codestudio/skills/`) | `/openspec-apply-change` |
| Codex | `codex` | `.agents/skills/` | `$openspec-apply-change` |
| Continue | `continue` | `.agents/skills/` (также в `.continue/skills/`) | `/openspec-apply-change` |
| CoStrict | `costrict` | `.agents/skills/` | `/openspec-apply-change` |
| Crush | `crush` | `.agents/skills/` (также в `.crush/skills/`) | `/openspec-apply-change` |
| Cursor | `cursor` | `.agents/skills/` | `/openspec-apply-change` |
| DeepSeek Harness | `dsh` | `.agents/skills/` | `/openspec-apply-change` |
| Devin Desktop (ранее Windsurf) | `devin` | `.agents/skills/` (также в `.devin/skills/`) | `/openspec-apply-change` |
| EasyCode | `easycode` | `.agents/skills/` | `/openspec-apply-change` |
| Factory Droid | `factory` | `.agents/skills/` | `/openspec-apply-change` |
| ForgeCode | `forgecode` | `.agents/skills/` (также в `.forge/skills/`) | `/openspec-apply-change` |
| Gemini CLI | `gemini` | `.agents/skills/` | `/openspec-apply-change` |
| GigaCode | `gigacode` | `.agents/skills/` | `/openspec-apply-change` |
| GitHub Copilot | `github-copilot` | `.agents/skills/` | `/openspec-apply-change` |
| Grok Build | `grok` | `.agents/skills/` (также в `.grok/skills/`) | `/openspec-apply-change` |
| GSD | `gsd` | `.agents/skills/` | запросите `openspec-apply-change` |
| Hermes Agent | `hermes` | `.agents/skills/` (также в `.hermes/skills/`) | `/openspec-apply-change` |
| iFlow | `iflow` | `.agents/skills/` (также в `.iflow/skills/`) | `/openspec-apply-change` |
| Junie | `junie` | `.agents/skills/` (также в `.junie/skills/`) | `/openspec-apply-change` |
| Kilo Code | `kilocode` | `.agents/skills/` | `/openspec-apply-change` |
| Kimi Code | `kimi` | `.agents/skills/` | `/skill:openspec-apply-change` |
| Kiro | `kiro` | `.agents/skills/` (также в `.kiro/skills/`) | `/openspec-apply-change` |
| Lingma | `lingma` | `.agents/skills/` (также в `.lingma/skills/`) | `/openspec-apply-change` |
| MiniMax Code | `minimax-code` | `.agents/skills/` (также в `.minimax/skills/`) | `/openspec-apply-change` |
| Mistral Vibe | `vibe` | `.agents/skills/` (также в `.vibe/skills/`) | `/openspec-apply-change` |
| Oh My Pi | `oh-my-pi` | `.agents/skills/` | `/openspec-apply-change` |
| OpenCode | `opencode` | `.agents/skills/` | `/openspec-apply-change` |
| Pi | `pi` | `.agents/skills/` | `/openspec-apply-change` |
| Qoder | `qoder` | `.agents/skills/` (также в `.qoder/skills/`) | `/openspec-apply-change` |
| Qwen Code | `qwen` | `.agents/skills/` (также в `.qwen/skills/`) | `/openspec-apply-change` |
| Rovo Dev CLI | `rovodev` | `.agents/skills/` (также в `.rovodev/skills/`) | запросите `openspec-apply-change` |
| Trae | `trae` | `.agents/skills/` (также в `.trae/skills/`) | `/openspec-apply-change` |
| [Veai](https://veai.ru/docs/veai/download) | `veai` | `.agents/skills/` | `/openspec-apply-change` |
| Warp | `warp` | `.agents/skills/` | `/openspec-apply-change` |
| ZCode | `zcode` | `.agents/skills/` (также в `.zcode/skills/`) | `/openspec-apply-change` |
| Zoo Code | `roocode` | `.agents/skills/` (также в `.roo/skills/`) | `/openspec-apply-change` |
| Другие / Универсальные | `agents` | `.agents/skills/` | `/openspec-apply-change` |

- **Вызов навыка**: регистрирует ли инструмент навыки как вводимые элементы, зависит от поведения самого инструмента. В столбце показано написание, которое OpenSpec использует в сгенерированных файлах и в подсказке, выводимой при инициализации. Если ввод ничего не даёт, обратитесь к документации вашего инструмента.

## Подключение другого инструмента

Инструменту, который читает `.agents/skills/`, ничего не нужно: выберите `agents` при инициализации ([Другие / Универсальные](#other--universal-shared-agents-skills)). Инструмент, который читает только собственную папку, можно направить на общую копию одной ссылкой. В терминале, из корня проекта:

```bash
mkdir -p .mytool
ln -s ../.agents/skills .mytool/skills
```

В Windows, в командной строке:

```
mkdir .mytool
mklink /J .mytool\skills .agents\skills
```

При глобальных навыках создайте ссылку в домашней папке: `ln -s ~/.agents/skills ~/.mytool/skills`.

Замените `.mytool` папкой вашего инструмента. Если в инструменте уже есть собственная папка `skills/`, свяжите каждый навык отдельно: `ln -s ../../.agents/skills/openspec-propose .mytool/skills/openspec-propose`.

**Коммит ссылок**: Git хранит ссылки как ссылки. Коллеге на Windows следует выполнить `git config --global core.symlinks true` (или клонировать через `git clone -c core.symlinks=true <url>`) и включить режим разработчика, чтобы можно было создавать ссылки. Иначе каждая ссылка будет извлечена как небольшой текстовый файл, который `openspec update` заменит обычной копией навыка. Соединение (junction), созданное через `mklink /J`, не коммитится как ссылка; создавайте его заново на каждой машине.

## Примечания по инструментам

Инструменты, не перечисленные здесь, работают в точности так, как указано в их строке.

### Amazon Q Developer (прекращена поддержка)

OpenSpec 2.0 больше не поддерживает Amazon Q Developer: он не может загружать навыки, а AWS закрывает его в пользу Kiro. `openspec init --tools amazon-q` завершается с этим сообщением. В проекте, настроенном для него, `openspec update` удаляет промпты и навыки, которые OpenSpec записал в `.amazonq/`, а изменённые вами файлы сохраняет и перечисляет. Настройте вместо него Kiro: `openspec init --tools kiro`.

### Antigravity

- **Текущая папка**: Antigravity v1.20.5 и новее читают навыки и процессы рабочей области из `.agents/`.
- **Устаревшая папка**: после того как OpenSpec записывает замены, он удаляет эквивалентные сгенерированные файлы из `.agent/`. Пользовательские файлы и изменённые сгенерированные файлы остаются в `.agent/` для вашей проверки.
- **Общие навыки**: Antigravity читает ту же копию `.agents/skills/`, что и любой другой инструмент. Процессы, которые OpenSpec записал в `.agents/workflows/` до 2.0, удаляются при обновлении.
- **Глобальные навыки**: при [установке на уровне компьютера](../start/setup.md#install-the-skills-once-for-every-project) пакет `skills` хранит навыки Antigravity в `~/.gemini/config/skills/` в виде ссылок на общую копию или копий. `openspec update` поддерживает их актуальность.

### Cline

Навыки — это общая копия в `.agents/skills/`. Процессы, которые OpenSpec записал в `.clinerules/workflows/` до 2.0, удаляются при обновлении; ваши собственные правила там остаются нетронутыми.

### Codex

- **CLI и расширение IDE**: упомяните `$openspec-propose` вместе с вашей идеей или запустите `/skills`, чтобы выбрать навык. Codex не распознаёт `/openspec-propose` ([проблема в основном репозитории](https://github.com/openai/codex/issues/11817)).
- **Настольное приложение**: откройте раздел навыков на боковой панели и выберите `openspec-propose`. В [документации по навыкам OpenAI](https://learn.chatgpt.com/docs/build-skills) описаны оба интерфейса.
- **Общая папка**: Codex читает ту же копию `.agents/skills/`, что и любой другой инструмент. Навыки ссылаются друг на друга по имени (`openspec-apply-change`), которое Codex вызывает как `$openspec-apply-change`.
- **Устаревший путь**: навыки, установленные в `.codex/skills/` старыми версиями, переносятся при следующем запуске `openspec update`.

### DeepSeek Harness

- **Корень проекта**: DSH использует ближайший родительский каталог, содержащий `.git`, или текущий каталог вне Git. Запустите `openspec init --tools dsh` там. Для вложенного проекта OpenSpec добавьте абсолютный путь к его каталогу `.agents/skills/` в `customSkillDirs` в DSH. Навыки из корня Git по-прежнему имеют приоритет при совпадении имён ([правила обнаружения в основном репозитории](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/skill/skill-filesystem)).
- **Старые копии**: копия в `.dsh/skills/`, оставшаяся с версий до 2.0, имела бы приоритет над `.agents/skills/`. `openspec update` удаляет неизменённые копии и сообщает о тех, которые вы меняли.

### Devin Desktop (ранее Windsurf)

- **Оба агента**: Devin Desktop и Devin Local оба запускают общие навыки. Процессы, которые OpenSpec записал в `.devin/workflows/` до 2.0, удаляются при обновлении.
- **Переименование**: `--tools windsurf` по-прежнему разрешается в `devin`. Проекту, содержащему файлы OpenSpec в устаревшей папке `.windsurf/`, при следующем запуске `openspec update` будет предложено перенести их.

### GitHub Copilot

- **Навыки**: Copilot загружает `.agents/skills/openspec-*/SKILL.md`. Вызывайте навык как `/openspec-<skill>`. В CLI, если навык исчезает, хотя его файл всё ещё существует, запустите `/skills reload`, а затем `/skills info openspec-propose`, чтобы подтвердить обнаружение. В IDE перезапустите её.
- **Старые файлы промптов**: файлы `.github/prompts/opsx-*.prompt.md`, которые OpenSpec записал до 2.0, удаляются при обновлении.

### GSD

- **Навыки проекта**: GSD читает процессы OpenSpec из [`.agents/skills/`](https://github.com/open-gsd/gsd-pi/blob/main/docs/user-docs/skills.md).
- **Вызов**: попросите GSD использовать навык `openspec-<workflow>`. GSD также может выбрать подходящий навык через свою настройку обнаружения навыков.
- **Без файлов субагентов**: [`.gsd/agents/`](https://github.com/open-gsd/gsd-pi/blob/main/docs/user-docs/subagents.md) содержит определения субагентов GSD. OpenSpec не записывает туда навыки процессов.

### Hermes Agent

OpenSpec связывает каждый навык с папкой проекта `.hermes/skills/`. Hermes v2026.6.5 и новее загружают эту папку, как только вы доверяете репозиторию: выполните `hermes skills trust` внутри проекта. До этого Hermes показывает уведомление, что нашёл навыки проекта, но не загрузил их. В более старых версиях вместо этого добавьте папку проекта `.hermes/skills/` в `skills.external_dirs` в файле `~/.hermes/config.yaml`. Инициализация выводит это напоминание после установки.

### MiniMax Code

Установки в проект используют `.minimax/skills/`. Глобальные установки используют `~/.minimax/skills/`.

### Warp

- **Что занимает OpenSpec**: ничего в `.warp/`. Настройки Warp и файл `WARP.md` не создаются и не редактируются.

### Другие / Универсальные (общие навыки `.agents`)

- **Когда подходит**: любой инструмент, который читает общую папку `.agents/skills/`, включая инструменты, не представленные отдельной строкой в матрице. Выбирайте этот вариант, если вашего ассистента нет в списке. Поле поиска в меню инициализации находит его по запросам `universal`, `other`, `generic`, `custom`, `proprietary`, `unlisted`, `unsupported`, `vendor-neutral` или `agents.md`.
- **Совместно с другими инструментами**: все инструменты читают это одно дерево навыков. `.openspec-target` перечисляет инструменты, настроенные в проекте. Чтобы удалить инструмент, удалите его папку (а для инструмента без собственной папки — его строку в `.openspec-target`).
- **Пользовательские навыки**: выбирайте имя, отличное от встроенных навыков OpenSpec. Обновление заменяет встроенные навыки инструкциями для версии запущенного CLI и не трогает навыки с отдельными именами.
- **`AGENTS.md`**: не создаётся и не редактируется. Целью является папка `.agents/`, а не этот файл.
