# Переменные окружения

> Все переменные окружения, которые считывает OpenSpec.

<!-- Skeleton: headings only. This page is the telemetry opt-out's home
(README TODO): OPENSPEC_TELEMETRY=0, DO_NOT_TRACK=1, auto-disabled in CI, plus
what's collected. start/installation.md's Deno section links here to explain
its network-permission flag. XDG vars move the config/data directories. -->

## OPENSPEC_TELEMETRY

## DO_NOT_TRACK

## XDG_CONFIG_HOME и XDG_DATA_HOME

## OPENSPEC_SKILLS_SCOPE

Задайте `global` или `project`, чтобы выбрать, куда `openspec init` устанавливает навыки для нового репозитория. Явно указанный `--scope` имеет приоритет. Навыки, уже находящиеся в репозитории, остаются на месте.

Для CI-задачи, которой нужны навыки агента в её рабочей копии:

```bash
OPENSPEC_SKILLS_SCOPE=project openspec init --tools claude
```

Задача, которая только проверяет, может сразу запускать `openspec validate --all`.
