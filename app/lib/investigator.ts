// コフォリアビルダー — 探索者データの状態モデルと導出セレクタ（UI 専用・型安全）。
//
// CoC6 の計算そのものは lib/coc6.mjs が正。ここは「画面が持つ状態」と
// 「その状態から画面/コマに必要な値を導く」層に徹する。
//
// 数値入力は文字列で保持する（空欄を許すため）。空欄や不正値は 0 として解釈し、
// 計算境界で数値へ解決する。localStorage の読み書きは serialize/parse を通し、
// 壊れた保存で画面を落とさないよう防御する。

import type { Abilities, AbilityKey } from "./coc6.mjs";
import {
  ABILITY_KEYS,
  SKILL_CATEGORIES,
  SKILLS_FLAT,
  deriveStats,
  skillBaseValue,
  skillTotal,
} from "./coc6.mjs";
import type { DerivedStats, Skill } from "./coc6.mjs";
import type { SkillTotal } from "./cocofolia.mjs";

export const STORAGE_KEY = "cocofolia:investigator";
export const THEME_KEY = "cocofolia:theme";
export const DEFAULT_COLOR = "#6b7fb0";

export interface Profile {
  name: string;
  occupation: string;
  age: string;
  gender: string;
  color: string;
}

/** 数値項目は生の入力文字列で持つ（空欄可）。 */
export type StrMap = Record<string, string>;
export type AbilityStrMap = Record<AbilityKey, string>;

export interface InvestigatorState {
  profile: Profile;
  abilities: AbilityStrMap;
  /** 技能の初期値の手動上書き（回避・母国語は対象外。空欄＝既定値）。 */
  bases: StrMap;
  /** 職業技能ポイントの割り振り。 */
  occ: StrMap;
  /** 興味（趣味）技能ポイントの割り振り。 */
  interest: StrMap;
}

/** 生入力を 0 以上の整数へ。空欄・不正値は 0。 */
export function toInt(raw: string | undefined): number {
  const n = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function emptyAbilities(): AbilityStrMap {
  return ABILITY_KEYS.reduce((acc, k) => {
    acc[k] = "";
    return acc;
  }, {} as AbilityStrMap);
}

export function initialState(): InvestigatorState {
  return {
    profile: {
      name: "",
      occupation: "",
      age: "",
      gender: "",
      color: DEFAULT_COLOR,
    },
    abilities: emptyAbilities(),
    bases: {},
    occ: {},
    interest: {},
  };
}

/** 生入力の能力値マップを数値の Abilities へ解決する。 */
export function resolveAbilities(raw: AbilityStrMap): Abilities {
  return ABILITY_KEYS.reduce((acc, k) => {
    acc[k] = toInt(raw[k]);
    return acc;
  }, {} as Abilities);
}

/** 初期値の手動上書き（数値化・空欄は除外）。 */
function resolveBases(bases: StrMap): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(bases)) {
    if (String(v).trim() !== "") out[k] = toInt(v);
  }
  return out;
}

export interface SkillRow {
  name: string;
  category: string;
  /** 初期値が能力値から算出される（回避・母国語）＝初期値欄は編集不可。 */
  isFormula: boolean;
  base: number;
  occ: number;
  interest: number;
  total: number;
}

export interface PointPool {
  used: number;
  budget: number;
  remaining: number;
  over: boolean;
}

export interface Sheet {
  abilities: Abilities;
  derived: DerivedStats;
  rows: SkillRow[];
  occPool: PointPool;
  interestPool: PointPool;
  /** 探索者名が入力済みか（未署名なら搬出不可）。 */
  signed: boolean;
  /** 8能力すべてが 1 以上（0/空が無い）か。 */
  abilitiesComplete: boolean;
  /** 職業P・趣味P とも配分超過が無いか。 */
  pointsOk: boolean;
  /** コマとして確定できるか（能力値完備かつ配分超過なし）。署名は別ゲート。 */
  valid: boolean;
}

function rowFor(
  skill: Skill,
  abilities: Abilities,
  bases: Record<string, number>,
  occRaw: StrMap,
  interestRaw: StrMap,
): SkillRow {
  const category =
    SKILL_CATEGORIES.find((c) => c.skills.includes(skill))?.name ?? "";
  const isFormula = Boolean(skill.baseAbility);
  const base = skillBaseValue(skill, abilities, bases);
  const occ = toInt(occRaw[skill.name]);
  const interest = toInt(interestRaw[skill.name]);
  return {
    name: skill.name,
    category,
    isFormula,
    base,
    occ,
    interest,
    total: skillTotal(base, occ, interest),
  };
}

function pool(used: number, budget: number): PointPool {
  return { used, budget, remaining: budget - used, over: used > budget };
}

/** 状態から画面・書き出しに必要な導出値を一括で計算する。 */
export function computeSheet(state: InvestigatorState): Sheet {
  const abilities = resolveAbilities(state.abilities);
  const bases = resolveBases(state.bases);
  const derived = deriveStats(abilities);
  const rows = SKILLS_FLAT.map((s) =>
    rowFor(s, abilities, bases, state.occ, state.interest),
  );
  const occUsed = rows.reduce((sum, r) => sum + r.occ, 0);
  const interestUsed = rows.reduce((sum, r) => sum + r.interest, 0);
  const occPool = pool(occUsed, abilities.EDU * 20);
  const interestPool = pool(interestUsed, abilities.INT * 10);
  const abilitiesComplete = ABILITY_KEYS.every((k) => abilities[k] > 0);
  const pointsOk = !occPool.over && !interestPool.over;
  return {
    abilities,
    derived,
    rows,
    occPool,
    interestPool,
    signed: state.profile.name.trim().length > 0,
    abilitiesComplete,
    pointsOk,
    valid: abilitiesComplete && pointsOk,
  };
}

/** コマ書き出し用の技能配列（初期値0かつ未割振りの技能は省いてノイズを減らす）。 */
export function exportSkills(rows: SkillRow[]): SkillTotal[] {
  return rows
    .filter((r) => r.total > 0)
    .map((r) => ({ name: r.name, total: r.total }));
}

/* -------------------------------------------------- localStorage 直列化（防御的） */

export function serialize(state: InvestigatorState): string {
  return JSON.stringify({ v: 1, ...state });
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const strMap = (v: unknown): StrMap => {
  const out: StrMap = {};
  if (isRecord(v)) {
    for (const [k, val] of Object.entries(v)) {
      if (typeof val === "string") out[k] = val;
      else if (typeof val === "number" && Number.isFinite(val))
        out[k] = String(val);
    }
  }
  return out;
};

const str = (v: unknown, fallback: string): string =>
  typeof v === "string" ? v : fallback;

function parseAbilities(v: unknown): AbilityStrMap {
  const out = emptyAbilities();
  if (isRecord(v)) {
    for (const k of ABILITY_KEYS) {
      const raw = v[k];
      if (typeof raw === "string") out[k] = raw;
      else if (typeof raw === "number" && Number.isFinite(raw))
        out[k] = String(raw);
    }
  }
  return out;
}

/** 任意の値を状態へ。形が違えば null（＝復元しない）。 */
export function fromUnknown(data: unknown): InvestigatorState | null {
  if (!isRecord(data)) return null;
  const p = isRecord(data.profile) ? data.profile : {};
  return {
    profile: {
      name: str(p.name, ""),
      occupation: str(p.occupation, ""),
      age: str(p.age, ""),
      gender: str(p.gender, ""),
      color: str(p.color, DEFAULT_COLOR),
    },
    abilities: parseAbilities(data.abilities),
    bases: strMap(data.bases),
    occ: strMap(data.occ),
    interest: strMap(data.interest),
  };
}

/** 保存文字列を状態へ。壊れていれば null（＝復元しない）。 */
export function parse(json: string | null): InvestigatorState | null {
  if (!json) return null;
  try {
    return fromUnknown(JSON.parse(json));
  } catch {
    return null;
  }
}

export type { AbilityKey, Abilities };
