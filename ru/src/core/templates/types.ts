/**
 * Базовые типы шаблонов для skills и слэш-команд.
 */

export interface SkillTemplate {
  name: string;
  description: string;
  instructions: string;
  license?: string;
  compatibility?: string;
  metadata?: Record<string, string>;
  /**
   * Подробности, вынесенные из SKILL.md: каждая запись устанавливается как
   * `references/<file>` рядом с ним, а в SKILL.md указано, когда её читать.
   *
   * Сгенерированный SKILL.md получает `metadata.references` — короткий хэш
   * этих файлов. Изменение справочного файла меняет этот хэш, поэтому меняется
   * и SKILL.md, а `openspec update` переустанавливает весь навык.
   */
  references?: Record<string, string>;
}

export interface CommandTemplate {
  name: string;
  description: string;
  category: string;
  tags: string[];
  content: string;
}
