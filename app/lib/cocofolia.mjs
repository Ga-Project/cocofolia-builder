// コフォリアビルダー — ココフォリア(CCFOLIA)のコマ JSON を組み立てる純関数。
//
// 出力は { kind:"character", data:{...} }。JSON.stringify の既定（改行なし＝ミニファイ）で
// クリップボードへ渡す前提。CCFOLIA はトークン間に生の改行が入った JSON を受け付けないため、
// 改行は memo / commands の「文字列の中」だけに \r\n として持たせる。

import { ABILITY_KEYS, deriveStats } from "./coc6.mjs";

/** コマンド行の連結・memo の改行に使う。 */
const CRLF = "\r\n";

/**
 * ダイスボット用のコマンド文字列（1行1コマンド、CRLF 連結）を作る。
 * 順序: SAN値チェック → 8能力(×5) → 幸運/アイデア/知識 → 全技能(現在値)。
 */
export function buildCommands(abilities, derived, skills) {
  const lines = [`CCB<=${derived.sanStart} 【SAN値チェック】`];
  for (const key of ABILITY_KEYS)
    lines.push(`CCB<=${abilities[key] * 5} 【${key}】`);
  lines.push(`CCB<=${derived.luck} 【幸運】`);
  lines.push(`CCB<=${derived.idea} 【アイデア】`);
  lines.push(`CCB<=${derived.know} 【知識】`);
  for (const s of skills) lines.push(`CCB<=${s.total} 【${s.name}】`);
  return lines.join(CRLF);
}

/** コマのメモ欄。空欄の項目は行ごと省く。 */
export function buildMemo({ name, occupation, age, gender }) {
  const lines = [`PC：${name}`];
  if (occupation) lines.push(`職業：${occupation}`);
  if (age) lines.push(`年齢：${age}`);
  if (gender) lines.push(`性別：${gender}`);
  return lines.join(CRLF);
}

/**
 * コマ本体を組み立てる。
 * @param input.abilities 8能力の数値
 * @param input.skills [{name, total}] 出力する技能（現在値つき）
 * status(HP/MP/SAN) は value===max、params の値は全て文字列。
 */
export function buildKoma(input) {
  const {
    name,
    occupation = "",
    age = "",
    gender = "",
    color,
    abilities,
    skills,
  } = input;
  const derived = deriveStats(abilities);

  const params = ABILITY_KEYS.map((key) => ({
    label: key,
    value: String(abilities[key]),
  }));
  params.push({ label: "幸運", value: String(derived.luck) });
  params.push({ label: "アイデア", value: String(derived.idea) });
  params.push({ label: "知識", value: String(derived.know) });
  params.push({ label: "DB", value: derived.db });

  return {
    kind: "character",
    data: {
      name,
      initiative: abilities.DEX,
      memo: buildMemo({ name, occupation, age, gender }),
      externalUrl: "",
      color,
      commands: buildCommands(abilities, derived, skills),
      status: [
        { label: "HP", value: derived.hp, max: derived.hp },
        { label: "MP", value: derived.mp, max: derived.mp },
        { label: "SAN", value: derived.sanStart, max: derived.sanMax },
      ],
      params,
    },
  };
}
