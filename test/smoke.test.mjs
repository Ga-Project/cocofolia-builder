// コフォリアビルダー — CoC6 計算とココフォリア書き出しの単体テスト。
// 標準ランナー（node --test）のみ。外部依存なし。実行: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { deriveStats, damageBonus, skillTotal } from "../app/lib/coc6.mjs";
import { buildKoma } from "../app/lib/cocofolia.mjs";

/** 8能力を一括で埋めるヘルパー（未指定は 10）。 */
function ab(overrides = {}) {
  return {
    STR: 10,
    CON: 10,
    POW: 10,
    DEX: 10,
    APP: 10,
    SIZ: 10,
    INT: 10,
    EDU: 10,
    ...overrides,
  };
}

/* ----------------------------------------- 1. 二次ステータスの算出 */

test("HP は (CON+SIZ)/2 の半分繰り上げ（13.5→14）", () => {
  const d = deriveStats(ab({ CON: 13, SIZ: 14 }));
  assert.equal(d.hp, 14);
});

test("HP: 端数なしはそのまま（CON10,SIZ10→10）", () => {
  assert.equal(deriveStats(ab({ CON: 10, SIZ: 10 })).hp, 10);
});

test("MP=POW / SAN=幸運=POW×5 / アイデア=INT×5 / 知識=EDU×5 / 回避=DEX×2", () => {
  const d = deriveStats(ab({ POW: 12, INT: 13, EDU: 15, DEX: 11 }));
  assert.equal(d.mp, 12);
  assert.equal(d.sanStart, 60);
  assert.equal(d.sanMax, 60);
  assert.equal(d.luck, 60);
  assert.equal(d.idea, 65);
  assert.equal(d.know, 75);
  assert.equal(d.dodge, 22);
  assert.equal(d.ownLanguage, 75);
});

test("技能合計は上限99（母国語などが振り切れてもクランプ）", () => {
  assert.equal(skillTotal(80, 30, 10), 99);
  assert.equal(skillTotal(25, 20, 5), 50);
});

/* ----------------------------------------- 2. ダメージ・ボーナスの境界 */

test("DB テーブルの境界値", () => {
  assert.equal(damageBonus(12), "-1D6");
  assert.equal(damageBonus(16), "-1D4");
  assert.equal(damageBonus(24), "±0");
  assert.equal(damageBonus(32), "+1D4");
  assert.equal(damageBonus(40), "+1D6");
  assert.equal(damageBonus(56), "+2D6");
  // 41-56 は +2D6、以降16ごとに +1D6
  assert.equal(damageBonus(41), "+2D6");
  assert.equal(damageBonus(57), "+3D6");
  assert.equal(damageBonus(73), "+4D6");
});

/* ----------------------------------------- 3. ココフォリアのコマ書き出し */

test("buildKoma: 形・status/params・initiative・ミニファイ整合", () => {
  const abilities = ab({
    STR: 13,
    CON: 13,
    POW: 14,
    DEX: 12,
    APP: 9,
    SIZ: 14,
    INT: 15,
    EDU: 16,
  });
  const koma = buildKoma({
    name: "赤峰 律",
    occupation: "私立探偵",
    age: "31",
    gender: "男",
    color: "#6b7fb0",
    abilities,
    skills: [
      { name: "目星", total: 70 },
      { name: "図書館", total: 45 },
    ],
  });

  assert.equal(koma.kind, "character");

  // status は HP/MP/SAN、いずれも value===max（作成直後の満タン）
  const status = Object.fromEntries(koma.data.status.map((s) => [s.label, s]));
  for (const label of ["HP", "MP", "SAN"]) {
    assert.ok(status[label], `${label} が status に無い`);
    assert.equal(
      status[label].value,
      status[label].max,
      `${label} は value===max`,
    );
  }
  assert.equal(status.MP.value, 14); // MP=POW
  assert.equal(status.SAN.value, 70); // SAN=POW×5

  // params に8能力が「文字列」で含まれる
  const params = Object.fromEntries(
    koma.data.params.map((p) => [p.label, p.value]),
  );
  for (const key of ["STR", "CON", "POW", "DEX", "APP", "SIZ", "INT", "EDU"]) {
    assert.equal(typeof params[key], "string", `${key} の value は文字列`);
    assert.equal(params[key], String(abilities[key]));
  }
  assert.equal(params.DB, "+1D4"); // STR13+SIZ14=27 → +1D4

  // initiative は DEX の数値
  assert.equal(koma.data.initiative, 12);

  // ミニファイ: 直列化にトークン間の生改行が無い（改行は文字列内の \r\n エスケープのみ）
  const json = JSON.stringify(koma);
  assert.equal(json.indexOf("\n"), -1, "生の LF が含まれてはいけない");
  assert.equal(json.indexOf("\r"), -1, "生の CR が含まれてはいけない");
  // パースして往復一致
  assert.deepStrictEqual(JSON.parse(json), koma);

  // commands は文字列内に CRLF を持つ（貼り付け時に複数行のダイスコマンドになる）
  assert.ok(koma.data.commands.includes("\r\n"), "commands は CRLF 区切り");
  assert.ok(koma.data.commands.includes("【SAN値チェック】"));
});
