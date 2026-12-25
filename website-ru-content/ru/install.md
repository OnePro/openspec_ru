# Установка openspec-ru

> Точная последовательность: от пустого проекта до русского OpenSpec за четыре шага. Команды закреплены на версии OpenSpec 2.4.x.

> [!NOTE]
> Страница проекта openspec_ru, не апстрима. Официальная инструкция по OpenSpec — [в разделе «Установка»](/docs/installation).

## Быстрый старт: всё одним блоком

Предусловия: в корне проекта инициализирован git (если нет — сначала `git init`) и установлен Node.js 22.20.0+.

```bash
# 1. Установите CLI OpenSpec один раз на компьютер
#    macOS/Linux:
curl -fsSL https://openspec.dev/cli/install.sh | sh
#    Windows (PowerShell):
#    irm https://openspec.dev/cli/install.ps1 | iex

# 2. Перейдите в корень вашего git-проекта
cd ~/projects/my-project

# 3. Установите openspec-ru: выполнит openspec init сам и накатит русские артефакты
npx --yes github:OnePro/openspec_ru#v2.4.2 init
```

После выполнения проверьте результат (шаг 3 ниже). Пояснения к каждому шагу и разбор ошибок — далее.

## Шаг 0. Подготовьте проект

Перейдите в корень вашего проекта. Патчеру нужен git-репозиторий: без него установка заблокируется.

```bash
cd ~/projects/my-project
git rev-parse --is-inside-work-tree
```

- Вывелось `true` — переходите к шагу 1.
- Вывелось ошибку — выполните `git init`, затем повторите проверку.

Также понадобятся Node.js с npm (для `npx`): версия 22.20.0 или новее. Проверка: `node --version`.

## Шаг 1. Установите CLI OpenSpec

Выполните один раз на компьютере (вне зависимости от числа проектов).

**macOS и Linux:**

```bash
curl -fsSL https://openspec.dev/cli/install.sh | sh
```

**Windows (PowerShell):**

```powershell
irm https://openspec.dev/cli/install.ps1 | iex
```

Чтобы установщик взял именно версию 2.4.x (к которой привязан перевод), задайте переменную до выполнения команды:

```bash
export OPENSPEC_VERSION=v2.4.2   # macOS/Linux
# Windows PowerShell:
# $env:OPENSPEC_VERSION = "v2.4.2"
```

**Проверка:**

```bash
openspec --version
```

Должно вывестись `2.4.x`. Если команда не найдена — перезапустите терминал или добавьте `~/.local/bin` в PATH (установщик напечатает инструкцию). Если версия другая — не продолжайте: обновите или переустановите OpenSpec до 2.4.x.

## Шаг 2. Установите openspec-ru

В корне проекта (там, где `.git`):

```bash
npx --yes github:OnePro/openspec_ru#v2.4.2 init
```

Команда выполнит штатный `openspec init` сама: выберите в меню ИИ-инструменты проекта (или передайте сразу, например `--tools claude`). Затем патчер накатит русские skills (роутер `/openspec` и `/openspec-*`) и установит команду `openspec-ru` в ваш PATH.

Неинтерактивный вариант для CI или скриптов:

```bash
npx --yes github:OnePro/openspec_ru#v2.4.2 init --tools claude
```

## Шаг 3. Проверьте результат

1. В корне проекта появился `openspec/` с русским конфигом — откройте `openspec/config.yaml`, там должно быть `Language: Russian`.
2. В каталоге скиллов появились русские `SKILL.md` (включая роутер `openspec/SKILL.md` и `openspec/references/*.md`): например, в `~/.agents/skills/` (глобальный режим по умолчанию) или в `.agents/skills/` и симлинках инструментов вроде `.claude/skills/` (проектный режим `--scope project`).

Если skills появились не у всех выбранных инструментов — выполните `npx --yes github:OnePro/openspec_ru#v2.4.2 apply`.

## Глобальные и проектные skills (OpenSpec 2.x)

В OpenSpec 2.x skills по умолчанию ставятся глобально (`~/.agents/skills/`). У `openspec-ru apply` по умолчанию действует `--scope auto`: он читает `skillsScope` из `openspec/config.yaml` (при `skillsScope: project` обрабатывает только проект, иначе — глобальные скиллы, а также проектные скиллы и `openspec/config.yaml`, если они есть). Область можно задать явно:

```bash
openspec-ru apply --scope auto      # по умолчанию: по config.yaml + найденные корни
openspec-ru apply --scope global    # только глобальные skills (работает и без .git)
openspec-ru apply --scope project   # только в каталог текущего проекта
openspec-ru apply --scope all       # и глобально, и в проект
```

Для проектных skills при инициализации передавайте `openspec-ru init --scope project`. Команды `/opsx:*` в 2.x удалены: вместо них роутер `/openspec` и skills `/openspec-*`.

## Обновление

```bash
npx --yes github:OnePro/openspec_ru#v2.4.2 update
```

Команда обновляет установленные скиллы через штатный `openspec update` и накатывает свежий русский бандл (сам CLI `@fission-ai/openspec` обновляется отдельно через установщик или `npm`). Требует OpenSpec 2.4.x.

Перед вызовом `openspec update --force` команда `openspec-ru update` проверяет отпечатки (fingerprints) всех установленных скиллов и наличие legacy-файлов v1 (`/opsx:*`): если найдены ваши ручные правки или legacy-файлы, обновление останавливается со списком путей (переопределить можно явным `--force`, при этом ручные правки будут перезаписаны). Откат на английские скиллы: `openspec update --force`.

Если вы всё ещё на OpenSpec 1.x, используйте релиз [`#v1.16.0`](https://github.com/OnePro/openspec_ru/tree/v1.16.0) с `OPENSPEC_RU_OFFLINE=1` (чтобы `update` не подтягивал ветку 2.x): `OPENSPEC_RU_OFFLINE=1 npx --yes github:OnePro/openspec_ru#v1.16.0 apply`.

## Если что-то пошло не так

- **«В каталоге не инициализирован Git»** — вернитесь к шагу 0: патчер намеренно не работает вне git-репозитория.
- **«не обнаружено установленных артефактов OpenSpec»** (при `apply`) — сначала выполните `init`, `apply` работает только поверх установленного OpenSpec.
- **Ошибка или предупреждение о расхождении версий** — версия вашего OpenSpec отличается от 2.4 (при расхождении мажорной версии, например 1.x с бандлом 2.4, патчер останавливается): обновите OpenSpec до 2.4.x, используйте тег `#v1.16.0` для 1.x или передайте `--allow-version-mismatch`.
