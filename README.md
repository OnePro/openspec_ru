<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/banner-dark.svg">
  <img src="assets/readme/banner-light.svg" alt="OpenSpec RU — спецификации и AI-навыки на русском" width="100%">
</picture>

<br/>

**OpenSpec на русском — от предложения до архивации изменений**

Переведённые AI-навыки, схемы и документация.<br/>
Локальная веб-панель для управления спецификациями и рабочим циклом изменений.

<br/>

<a href="https://github.com/Fission-AI/OpenSpec/releases/tag/v2.4.1"><img src="https://img.shields.io/badge/OpenSpec-2.4.1-4F46E5?style=flat-square" alt="OpenSpec 2.4.1"></a> <img src="https://img.shields.io/badge/Node.js-22.20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.20+"> <img src="https://img.shields.io/badge/platform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-64748B?style=flat-square" alt="Windows, macOS и Linux"> <img src="https://img.shields.io/badge/UI-local%20%C2%B7%20offline-059669?style=flat-square" alt="Локальная автономная панель">

<br/><br/>

[Быстрый старт](#быстрый-старт) · [Возможности](#возможности) · [Веб-панель](#веб-панель) · [Команды](#команды) · [Документация](https://openspec-ru.pages.dev/docs/ru) · [Разработка](#разработка)

</div>

---

## Быстрый старт

Требуется **Node.js 22.20+**. В корне Git-репозитория выполните:

```sh
# 1. Установите совместимый OpenSpec CLI
npm install -g @fission-ai/openspec@2.4

# 2. Инициализируйте проект и примените русский перевод
npx --yes github:OnePro/openspec_ru#v2.4.1 init

# 3. Откройте локальную панель
openspec-ru start web
```

Затем напишите AI-агенту: **«открой спеки»**.

Первый запуск через `npx` устанавливает команду `openspec-ru` в пользовательский `PATH` (`~/.openspec-ru/runtime`), поэтому дальше можно работать без `npx`.

<details>
<summary><strong>Уже установлен OpenSpec?</strong></summary>

Примените русские навыки и схемы к существующему проекту:

```sh
npx --yes github:OnePro/openspec_ru#v2.4.1 apply
# или
openspec-ru apply
```

Предпросмотр без записи и выбор области установки:

```sh
openspec-ru apply --dry-run
openspec-ru apply --scope global
openspec-ru apply --scope project
```

</details>

<details>
<summary><strong>Обновление и неинтерактивная установка</strong></summary>

```sh
# Установка навыков для конкретного инструмента
npx --yes github:OnePro/openspec_ru#v2.4.1 init --tools claude

# Хранить навыки в репозитории вместо глобальной установки
npx --yes github:OnePro/openspec_ru#v2.4.1 init --scope project --tools claude

# Обновить CLI-навыки, схемы и русский бандл
openspec-ru update
```

`update` проверяет SHA-256 установленных навыков и наличие legacy-файлов, останавливается при ручных правках, загружает совместимый бандл и запускает штатный `openspec update --force` перед применением перевода. Флаг `--force` разрешает перезапись ручных правок.

</details>

> **OpenSpec 1.x:** используйте бандл `#v1.16.0`. Для обновления без загрузки ветки 2.x: `OPENSPEC_RU_OFFLINE=1 npx --yes github:OnePro/openspec_ru#v1.16.0 apply`.

## Возможности

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Русские AI-навыки</h3>
      <p>Роутер <code>/openspec</code>, рабочие процессы, схемы артефактов и языковой контекст. Глобальная или проектная установка для официальных инструментов OpenSpec 2.x.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Канбан изменений</h3>
      <p>Пять состояний, прогресс задач, фильтры, сортировка, компактный список и архив. Карточка показывает следующее действие и путь к изменению.</p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>Читальня спецификаций</h3>
      <p>Поиск по содержимому, постоянные ссылки на требования и сценарии, навигация между основными и дельта-спецификациями.</p>
    </td>
    <td valign="top">
      <h3>Проверка и покрытие</h3>
      <p>Запуск <code>openspec validate</code>, ошибки и предупреждения со ссылками на документы, связь основных спецификаций с активными дельтами.</p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>Управление из браузера</h3>
      <p>Создание изменений, отметка задач, проверка и архивация через штатный CLI. Журнал сохраняет команду, статус, код завершения и вывод операции.</p>
    </td>
    <td valign="top">
      <h3>Актуальный перевод</h3>
      <p>Привязка к конкретному релизу апстрима, отпечатки исходников, детерминированная валидация и автоматическое обнаружение дрейфа.</p>
    </td>
  </tr>
</table>

## Веб-панель

<p align="center">
  <img src="assets/openspec-ru-ui-kanban.png" alt="OpenSpec RU — канбан-доска изменений" width="100%">
</p>

Панель работает локально и не зависит от внешних CDN. Начальный индекс содержит только метаданные; документы загружаются при открытии, архив — страницами. SSE обновляет затронутые документы, а поиск выполняется на сервере.

```sh
# Запуск; по умолчанию порт 3000, при занятости — 3001..3015
openspec-ru start web

# Фоновый режим и явный порт
openspec-ru start web --detach
openspec-ru start web --port 3000

# Остановка
openspec-ru stop web
```

В браузере доступны:

- создание изменения по имени и схеме через `openspec new change`;
- задачи с защитой от перезаписи параллельной правки `tasks.md`;
- центр проверки и матрица покрытия требований;
- безопасный предпросмотр архивации на временной копии `openspec/`;
- контекстная справка, светлая и тёмная темы, клавиатурная навигация.

Сервер слушает только loopback-адрес. Записывающие запросы требуют токен сеанса и проверку Origin; остановка через CLI использует токен из защищённого state-файла. В каталоге без `openspec/` запуск завершается с кодом `1`.

<details>
<summary><strong>Просмотр спецификаций в панели</strong></summary>

<p align="center">
  <img src="assets/openspec-ru-ui-specs.png" alt="OpenSpec RU — просмотр спецификаций проекта" width="100%">
</p>

</details>

## Рабочий цикл

```mermaid
flowchart LR
    A[Идея] --> B[Предложение]
    B --> C[Спецификации<br/>и дизайн]
    C --> D[Задачи]
    D --> E[Реализация]
    E --> F[Проверка]
    F --> G[Архив]
```

OpenSpec сохраняет историю решений в репозитории: от замысла и требований до реализации и архивированного изменения. Веб-панель показывает этот цикл наглядно, а все операции выполняет через штатный CLI.

## Команды

| Команда | Назначение |
| --- | --- |
| `openspec-ru init` | Инициализировать OpenSpec и сразу применить русский перевод |
| `openspec-ru apply` | Перевести навыки и схемы существующего проекта |
| `openspec-ru apply --dry-run` | Показать изменения без записи на диск |
| `openspec-ru update` | Проверить и обновить установленные артефакты |
| `openspec-ru start web` | Запустить локальную панель |
| `openspec-ru start web --detach` | Запустить панель в фоновом режиме |
| `openspec-ru stop web` | Остановить панель текущего проекта |

Для отката на английские навыки выполните `openspec update --force`.

<details>
<summary><strong>Поддерживаемые AI-инструменты</strong></summary>

Поддерживаются официальные инструменты OpenSpec 2.4.1; реестр автоматически извлекается из апстрима в `dist-ru/bundle-meta.json`.

- **Глобальный режим:** `~/.agents/skills/` и глобальные каталоги инструментов — `~/.claude/skills/`, `~/.cursor/skills/`, `~/.copilot/skills/`, `~/.gemini/skills/` и другие.
- **Проектный режим:** общий каталог `.agents/skills/` и относительные симлинки или копии в `.claude/skills/`, `.cursor/skills/`, `.github/skills/`, `.gemini/skills/`, `.pi/skills/`, `.opencode/skills/`, `.kiro/skills/` и других каталогах.

В OpenSpec 2.0 удалены slash-команды `/opsx:*` и поддержка Amazon Q Developer. Патчер обнаруживает старые файлы, выводит инструкцию миграции и не изменяет их.

</details>

## Синхронизация с апстримом

Перевод привязан к релизу из `upstream.json`:

| Параметр | Значение |
| --- | --- |
| Репозиторий | [`Fission-AI/OpenSpec`](https://github.com/Fission-AI/OpenSpec) |
| Тег | `v2.4.1` |
| Commit | `288182470c89874d098609396b98ce129ff4d4ab` |
| Проверка | Ежедневный drift-check в GitHub Actions |

Обновление привязки — осознанное действие: изменить `upstream.json`, выполнить `npm run drift:check`, затем перевести изменённые файлы по отчёту.

## Разработка

<details>
<summary><strong>Структура репозитория</strong></summary>

```text
ru/                 Переводы, зеркалирующие дерево апстрима
dist-ru/            Собранный бандл навыков, схем и метаданных
tools/apply/        CLI и ядро патчера openspec-ru
tools/web/          HTTP + SSE сервер и интерфейс панели
manifest.json       Реестр переводимых файлов и отпечатков исходников
.github/workflows/  Автоматическая проверка новых релизов и дрейфа
```

</details>

```sh
npm run manifest:seed        # Перегенерировать manifest.json
npm run drift:check          # Найти изменённые, удалённые и новые файлы
npm run drift:diff -- <путь> # Показать diff исходника
npm run translate            # LLM-перевод с валидацией и повторными попытками
npm run validate:ru          # Проверить все переведённые файлы
npm run lint:glossary        # Проверить соблюдение глоссария
npm run build:ru             # Собрать бандл dist-ru/
npm run apply:ru             # Применить русские артефакты к проекту
npm run web:start            # Запустить панель для текущего репозитория
npm run web:stop             # Остановить панель
npm run mark-translated -- <путь> [machine|reviewed]
npm test                     # Запустить unit- и E2E-тесты
```

`GITHUB_TOKEN` опционален: он снимает rate limit GitHub API и автоматически доступен в CI. Правила участия описаны в [CONTRIBUTING.md](CONTRIBUTING.md).

---

<div align="center">

[Документация](https://openspec-ru.pages.dev/docs/ru) ·
[Сайт](https://openspec-ru.pages.dev) ·
[OpenSpec](https://github.com/Fission-AI/OpenSpec) ·
[Issues](https://github.com/OnePro/openspec_ru/issues) ·
[Contributing](CONTRIBUTING.md)

</div>
