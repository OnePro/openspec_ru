# Сообщество

> Процессы и инструменты, созданные сообществом OpenSpec.

Эти схемы и проекты поддерживаются независимо и не одобрены командой OpenSpec. Установка и поддержка описаны в репозиториях.

## Примеры пользовательских схем

Чтобы попробовать схему, следуйте инструкции по установке из её репозитория. О создании и публикации собственной схемы читайте в разделе [Схемы](../customize/schemas.md).

| Схема | Что добавляет |
|---|---|
| [intent-driven](https://github.com/intent-driven-dev/openspec-schemas/tree/main/openspec/schemas/intent-driven) | Фиксирует цель изменения и записывает архитектурные решения в виде ADR. |
| [nanopm](https://github.com/nmrtn/nanopm/tree/main/openspec-schema) | Передаёт продуктовые аудиты, стратегию и PRD в предложения, дизайны и задачи OpenSpec. |
| [epic-driven](https://github.com/IvanFeric/openspec-epic-driven/tree/main/openspec/schemas/epic-driven) | Делит эпики на дочерние истории и отслеживает прогресс по ним. |
| [superpowers-bridge](https://github.com/JiangWay/openspec-schemas/tree/main/superpowers-bridge) | Связывает артефакты планирования OpenSpec с навыками выполнения Superpowers. |
| [anvil](https://github.com/jikkujoyce/openspec-schemas/tree/main/schemas/anvil) | Добавляет состязательное ревью, сопоставляет сценарии спецификаций с тестами и отслеживает, проходят ли они. |
| [egm](https://github.com/lutfi-zain/openspec-schema-egm) | Проводит несколько раундов состязательного ревью перед реализацией. |
| [e2e-runbooks](https://github.com/Lukk17/openspec-schemas/tree/master/openspec/schemas/e2e-runbooks) | Описывает повторяемые сквозные тестовые ранбуки и записывает каждый запуск. |
| [ml-research](https://github.com/idealo/openspec-schemas/tree/main/openspec/schemas/ml-research) | Выстраивает эксперименты по машинному обучению вокруг критериев оценки и зафиксированных результатов. |
| [secure-by-design](https://github.com/imsatinath/openspec-secure-by-design/tree/main/secure-by-design) | Расширяет стандартный процесс моделированием угроз, планированием безопасности и проверкой уязвимостей с учётом риска каждого изменения. |
| [code-migration](https://github.com/ryukirin/openspec-code-migration/tree/main/skills/migration-setup/schema/code-migration) | Помогает перенести унаследованные системы на новый язык или стек с сохранением текущего поведения. |
| [specwright](https://github.com/sh1ny/specwright/tree/main/schemas/specwright) | Подстраивает глубину дизайна и ревью под сложность изменения и сопоставляет тесты с требованиями. |
| [ks-gated](https://github.com/MiLoe255/ks-kompass/tree/main/schemas/ks-gated) | Требует классифицировать каждое изменение по критичности и уровню делегирования ИИ до постановки задач, а перед реализацией — получить подтверждение человека через агента. |

## Проекты сообщества

| Проект | Что добавляет |
|---|---|
| [OpenSpec Workbench](https://github.com/VeryComplexAndLongName/OpenSpec-UI) | Десктопный и веб-интерфейс для запуска агентов и наблюдения за их работой над изменениями OpenSpec. |
| [openspec-guard](https://github.com/guillaume-flambard/spec-guard) | CLI и GitHub Action, показывающие, какие сценарии OpenSpec покрыты тестами Vitest или Jest. |
| [rightcommit](https://github.com/rightcommit/rightcommit/blob/main/ADD-OPENSPEC.md) | Запускает процессы OpenSpec с Claude Code, Codex или Pi в самостоятельно развёрнутом инструменте, с необязательным ревью предложений. |
| [opsx-board](https://github.com/uzi0espil/opsx-board) | Панель для Claude Code: прогресс изменений, расход токенов, пулл-реквесты и следующие шаги. |
| [SpecTater](https://github.com/morhaf-ko/spectater) | Просмотр артефактов OpenSpec в браузере и отправка отзывов напрямую вашему агенту для программирования. |
| [herdr-openspec](https://github.com/optioni/herdr-openspec) | Терминальная панель для просмотра изменений OpenSpec, артефактов и прогресса задач рядом с агентами. |
| [openspec-steward](https://github.com/codecicada/openspec-steward) | Плагин для Claude Code: автоматизирует процессы изменений и с помощью CI находит пропущенные сценарии и дрейф спецификаций. |
| [living-architecture](https://github.com/MotleyAI/living-architecture) | Плагин и CLI для Claude Code: планирование изменений с OpenSpec и проверка кода по архитектурной модели LikeC4. |
| [spec-ctx](https://github.com/sonqh/spec-ctx) | CLI, который присваивает требованиям и сценариям стабильные идентификаторы и передаёт агентам нужные спецификации для каждой задачи. |
| [harness-sample](https://github.com/ccalabro/harness-sample) | Пример проекта на Python: агенты работают совместно, а утверждение спецификаций остаётся за людьми. |

## Добавьте схему или проект

Создали что-то на основе OpenSpec? Мы будем рады это увидеть.

Чтобы попасть в список, у схемы или проекта должны быть публичный репозиторий, открытая лицензия и документированное использование OpenSpec. Работа не должна зависеть от проприетарного облачного сервиса; необязательные облачные предложения допустимы.

[Создайте issue](https://github.com/Fission-AI/OpenSpec/issues/new/choose), указав название, ссылку на репозиторий, лицензию и одно предложение о том, что пользователи могут с этим делать. Пишите по фактам, без рекламных утверждений, реферальных и отслеживающих ссылок.

Чтобы обновить или удалить запись, используйте тот же порядок.
