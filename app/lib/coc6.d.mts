// coc6.mjs の型定義。実装(coc6.mjs)と1対1で対応させる。

export type AbilityKey = "STR" | "CON" | "POW" | "DEX" | "APP" | "SIZ" | "INT" | "EDU";

export type Abilities = Record<AbilityKey, number>;

export interface RollSpec {
  dice: number;
  sides: number;
  plus: number;
}

export interface AbilityDef {
  key: AbilityKey;
  label: string;
  roll: RollSpec;
  min: number;
  max: number;
}

export interface Skill {
  name: string;
  /** 固定の初期値を持つ技能はこちら。 */
  base?: number;
  /** 能力値から算出する技能（回避・母国語）はこちら。 */
  baseAbility?: AbilityKey;
  baseMul?: number;
}

export interface SkillCategory {
  name: string;
  skills: Skill[];
}

export interface DerivedStats {
  hp: number;
  mp: number;
  sanStart: number;
  sanMax: number;
  luck: number;
  idea: number;
  know: number;
  dodge: number;
  ownLanguage: number;
  db: string;
}

export const ABILITY_KEYS: AbilityKey[];
export const ABILITIES: AbilityDef[];
export const SKILL_CATEGORIES: SkillCategory[];
export const SKILLS_FLAT: Skill[];

export function rollDice(dice: number, sides: number, plus?: number): number;
export function rollAbility(key: AbilityKey): number;
export function damageBonus(strPlusSiz: number): string;
export function deriveStats(abilities: Abilities): DerivedStats;
export function skillBaseValue(
  skill: Skill,
  abilities: Abilities,
  overrides?: Record<string, number>,
): number;
export function skillTotal(base: number, occupation: number, interest: number): number;
