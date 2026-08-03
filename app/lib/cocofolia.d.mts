// cocofolia.mjs の型定義。

import type { Abilities, DerivedStats } from "./coc6.mjs";

export interface SkillTotal {
  name: string;
  total: number;
}

export interface KomaInput {
  name: string;
  occupation?: string;
  age?: string;
  gender?: string;
  color: string;
  abilities: Abilities;
  skills: SkillTotal[];
}

export interface KomaStatus {
  label: string;
  value: number;
  max: number;
}

export interface KomaParam {
  label: string;
  value: string;
}

export interface Koma {
  kind: "character";
  data: {
    name: string;
    initiative: number;
    memo: string;
    externalUrl: string;
    color: string;
    commands: string;
    status: KomaStatus[];
    params: KomaParam[];
  };
}

export function buildCommands(
  abilities: Abilities,
  derived: DerivedStats,
  skills: SkillTotal[],
): string;
export function buildMemo(input: {
  name: string;
  occupation?: string;
  age?: string;
  gender?: string;
}): string;
export function buildKoma(input: KomaInput): Koma;
