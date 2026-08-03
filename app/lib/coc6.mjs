// コフォリアビルダー — クトゥルフ神話TRPG(6版)の純粋ロジック。
//
// 副作用を持たない純関数と静的データだけを置く（DOM / React / localStorage に触れない）。
// node:test から直接 import して検証できるよう .mjs で書き、型は coc6.d.mts で与える。
// UI(TSX) からも同じ specifier "./lib/coc6.mjs" で値・型ともに読み込む。

/** 能力値の並び（ココフォリアの params やコマンド出力の基準順）。 */
export const ABILITY_KEYS = [
  "STR",
  "CON",
  "POW",
  "DEX",
  "APP",
  "SIZ",
  "INT",
  "EDU",
];

/**
 * 8能力の定義。roll は {dice}D{sides}+{plus} のダイス式。
 * min/max は入力欄の許容範囲（3D6=3〜18 など）に使う。
 */
export const ABILITIES = [
  { key: "STR", label: "筋力", roll: { dice: 3, sides: 6, plus: 0 } },
  { key: "CON", label: "体力", roll: { dice: 3, sides: 6, plus: 0 } },
  { key: "POW", label: "精神力", roll: { dice: 3, sides: 6, plus: 0 } },
  { key: "DEX", label: "敏捷性", roll: { dice: 3, sides: 6, plus: 0 } },
  { key: "APP", label: "外見", roll: { dice: 3, sides: 6, plus: 0 } },
  { key: "SIZ", label: "体格", roll: { dice: 2, sides: 6, plus: 6 } },
  { key: "INT", label: "知性", roll: { dice: 2, sides: 6, plus: 6 } },
  { key: "EDU", label: "教育", roll: { dice: 3, sides: 6, plus: 3 } },
].map((a) => ({
  ...a,
  min: a.roll.dice + a.roll.plus,
  max: a.roll.dice * a.roll.sides + a.roll.plus,
}));

/**
 * 技能リスト（6版の初期値を既定に持つ・編集可）。
 * base を数値で持つ技能はその値が既定の初期値。
 * baseAbility を持つ技能（回避・母国語）は初期値が能力値から算出される公式値で、
 * EDU/DEX の変化に追従する（利用者は初期値を書き換えず職業P/興味Pだけ振る）。
 */
export const SKILL_CATEGORIES = [
  {
    name: "戦闘系",
    skills: [
      { name: "回避", baseAbility: "DEX", baseMul: 2 },
      { name: "キック", base: 25 },
      { name: "組み付き", base: 25 },
      { name: "こぶし・パンチ", base: 50 },
      { name: "頭突き", base: 10 },
      { name: "投擲", base: 25 },
      { name: "マーシャルアーツ", base: 1 },
      { name: "拳銃", base: 20 },
      { name: "サブマシンガン", base: 15 },
      { name: "ショットガン", base: 30 },
      { name: "マシンガン", base: 15 },
      { name: "ライフル", base: 25 },
    ],
  },
  {
    name: "探索系",
    skills: [
      { name: "応急手当", base: 30 },
      { name: "鍵開け", base: 1 },
      { name: "隠す", base: 15 },
      { name: "隠れる", base: 10 },
      { name: "聞き耳", base: 25 },
      { name: "忍び歩き", base: 10 },
      { name: "写真術", base: 10 },
      { name: "精神分析", base: 1 },
      { name: "追跡", base: 10 },
      { name: "登攀", base: 40 },
      { name: "図書館", base: 25 },
      { name: "目星", base: 25 },
    ],
  },
  {
    name: "行動系",
    skills: [
      { name: "運転(自動車)", base: 20 },
      { name: "機械修理", base: 20 },
      { name: "重機械操作", base: 1 },
      { name: "乗馬", base: 5 },
      { name: "水泳", base: 25 },
      { name: "製作", base: 5 },
      { name: "操縦", base: 1 },
      { name: "跳躍", base: 25 },
      { name: "電気修理", base: 10 },
      { name: "変装", base: 1 },
    ],
  },
  {
    name: "交渉系",
    skills: [
      { name: "言いくるめ", base: 5 },
      { name: "信用", base: 15 },
      { name: "説得", base: 15 },
      { name: "値切り", base: 5 },
      { name: "母国語", baseAbility: "EDU", baseMul: 5 },
    ],
  },
  {
    name: "知識系",
    skills: [
      { name: "医学", base: 5 },
      { name: "オカルト", base: 5 },
      { name: "化学", base: 1 },
      { name: "クトゥルフ神話", base: 0 },
      { name: "芸術", base: 5 },
      { name: "経理", base: 10 },
      { name: "考古学", base: 1 },
      { name: "コンピューター", base: 1 },
      { name: "心理学", base: 5 },
      { name: "人類学", base: 1 },
      { name: "生物学", base: 1 },
      { name: "地質学", base: 1 },
      { name: "電子工学", base: 1 },
      { name: "天文学", base: 1 },
      { name: "博物学", base: 10 },
      { name: "物理学", base: 1 },
      { name: "法律", base: 5 },
      { name: "薬学", base: 1 },
      { name: "歴史", base: 20 },
    ],
  },
];

/** カテゴリを畳んだ技能の一覧（出力順・入力欄の並びの正）。 */
export const SKILLS_FLAT = SKILL_CATEGORIES.flatMap((c) => c.skills);

/** dice 個の sides 面ダイスを振り plus を足す。UI の「ダイスを振る」から使う。 */
export function rollDice(dice, sides, plus = 0) {
  let sum = plus;
  for (let i = 0; i < dice; i++) sum += 1 + Math.floor(Math.random() * sides);
  return sum;
}

/** 指定能力のダイス式で1回ロールする。 */
export function rollAbility(key) {
  const a = ABILITIES.find((x) => x.key === key);
  if (!a) throw new Error(`unknown ability: ${key}`);
  return rollDice(a.roll.dice, a.roll.sides, a.roll.plus);
}

/**
 * ダメージ・ボーナス（DB）。引数は STR+SIZ の合計。
 * ≤12:-1D6 / 13-16:-1D4 / 17-24:±0 / 25-32:+1D4 / 33-40:+1D6 /
 * 41-56:+2D6、以降16ごとに +1D6。
 */
export function damageBonus(strPlusSiz) {
  const s = strPlusSiz;
  if (s <= 12) return "-1D6";
  if (s <= 16) return "-1D4";
  if (s <= 24) return "±0";
  if (s <= 32) return "+1D4";
  if (s <= 40) return "+1D6";
  const dice = 2 + Math.floor((s - 41) / 16); // 41-56→2, 57-72→3, ...
  return `+${dice}D6`;
}

/** 半分繰り上げ（HP 算出用。正の値のみを扱う）。 */
function roundHalfUp(n) {
  return Math.floor(n + 0.5);
}

/**
 * 能力値から自動算出される二次ステータスをまとめて返す。
 * HP=切上((CON+SIZ)/2), MP=POW, SAN=幸運=POW×5, アイデア=INT×5,
 * 知識=EDU×5, 回避=DEX×2, 母国語=EDU×5, DB=STR+SIZ の表。
 */
export function deriveStats(abilities) {
  const { STR, CON, POW, DEX, INT, EDU, SIZ } = abilities;
  const sanMax = POW * 5;
  return {
    hp: roundHalfUp((CON + SIZ) / 2),
    mp: POW,
    sanStart: sanMax,
    sanMax,
    luck: POW * 5,
    idea: INT * 5,
    know: EDU * 5,
    dodge: DEX * 2,
    ownLanguage: EDU * 5,
    db: damageBonus(STR + SIZ),
  };
}

/** 技能の初期値（回避・母国語は能力値から算出、それ以外は override があれば優先）。 */
export function skillBaseValue(skill, abilities, overrides = {}) {
  if (skill.baseAbility) {
    return abilities[skill.baseAbility] * (skill.baseMul ?? 1);
  }
  const o = overrides[skill.name];
  return typeof o === "number" ? o : (skill.base ?? 0);
}

/** 技能の合計値（初期値+職業P+興味P、上限99）。 */
export function skillTotal(base, occupation, interest) {
  return Math.min(99, base + occupation + interest);
}
