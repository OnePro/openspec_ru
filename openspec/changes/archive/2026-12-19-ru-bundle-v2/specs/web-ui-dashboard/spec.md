# Дельта спецификации

## MODIFIED Requirements

### Requirement: AI-скилл openspec-ui и команда /opsx:ui

Бандл `dist-ru/` и патчер `applyRuPatch` SHALL включать и устанавливать скилл `openspec-ui` (`SKILL.md`) в активную область скиллов (глобальную и/или проектную), позволяя запускать (`start web --detach`) и останавливать (`stop web`) веб-панель запросами в сессии агента («открой спеки», «открой панель со спецификациями», «закрой спеки», `/openspec-ui`). В модели OpenSpec v2 отдельная slash-команда `/opsx:ui` не генерируется.

#### Scenario: Установка скилла openspec-ui патчером

- **WHEN** выполняется `openspec-ru apply` (или `init` / `update`)
- **THEN** в целевых каталогах скиллов создаётся или обновляется `openspec-ui/SKILL.md` без создания файлов команд `/opsx:*`
