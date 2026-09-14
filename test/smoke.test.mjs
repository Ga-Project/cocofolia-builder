// コフォリアビルダー — CoC6 計算とココフォリア書き出しの単体テスト。
// 標準ランナー（node --test）のみ。外部依存なし。実行: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { deriveStats, damageBonus, skillTotal } from "../app/lib/coc6.mjs";
import { buildKoma } from "../app/lib/cocofolia.mjs";
import {
  VAULT_CAPACITY,
  entryLabel,
  findEntry,
  formatSavedAt,
  isVaultFull,
  parseVault,
  removeEntry,
  serializeVault,
  upsertEntry,
} from "../app/lib/vault.mjs";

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

/* ----------------------------------------- 5. 保管庫（端末内の控え棚） */

/** 控え1件分のヘルパー。state は「探索者の状態らしさ」を満たす最小形。 */
function entry(id, name = id, state = { profile: { name } }) {
  return { id, name, savedAt: "2026-09-14T12:34:00.000Z", state };
}

/** 満杯の棚（VAULT_CAPACITY 件）。 */
const fullShelf = () =>
  Array.from({ length: VAULT_CAPACITY }, (_, i) => entry(`e${i}`));

test("空の棚に収めると1件増える", () => {
  const res = upsertEntry([], entry("a"));
  assert.equal(res.ok, true);
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].id, "a");
});

test("同じ id は追加ではなく差し替えになる", () => {
  const first = upsertEntry([], entry("a", "旧名")).entries;
  const res = upsertEntry(first, entry("a", "新名"));
  assert.equal(res.ok, true);
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].name, "新名");
});

test(`満杯(${VAULT_CAPACITY}件)への新規追加は拒否され棚は変わらない`, () => {
  const shelf = fullShelf();
  const res = upsertEntry(shelf, entry("new"));
  assert.equal(res.ok, false);
  assert.equal(res.reason, "full");
  assert.equal(res.entries.length, VAULT_CAPACITY);
  assert.equal(findEntry(res.entries, "new"), null);
});

test("満杯でも既存 id の差し替えは通る（枠を増やさない）", () => {
  const shelf = fullShelf();
  const res = upsertEntry(shelf, entry("e1", "差し替え後"));
  assert.equal(res.ok, true);
  assert.equal(res.entries.length, VAULT_CAPACITY);
  assert.equal(findEntry(res.entries, "e1").name, "差し替え後");
});

test("収容数は引数で変えられる（将来の解凍で既存呼び出しを壊さない）", () => {
  const shelf = fullShelf();
  assert.equal(isVaultFull(shelf, VAULT_CAPACITY + 1), false);
  const res = upsertEntry(shelf, entry("new"), VAULT_CAPACITY + 1);
  assert.equal(res.ok, true);
  assert.equal(res.entries.length, VAULT_CAPACITY + 1);
});

test("isVaultFull は収容数に達したときだけ true", () => {
  assert.equal(isVaultFull([]), false);
  assert.equal(isVaultFull(fullShelf()), true);
});

test("removeEntry は該当 id だけ外し、無い id では何も壊さない", () => {
  const shelf = fullShelf();
  assert.equal(removeEntry(shelf, "e1").length, VAULT_CAPACITY - 1);
  assert.equal(findEntry(removeEntry(shelf, "e1"), "e1"), null);
  assert.equal(removeEntry(shelf, "無い").length, VAULT_CAPACITY);
});

test("直列化して読み戻すと同じ棚になる", () => {
  const shelf = fullShelf();
  assert.deepEqual(parseVault(serializeVault(shelf)), shelf);
});

test("壊れた保存・null・想定外の形は空の棚として読む（画面を落とさない）", () => {
  assert.deepEqual(parseVault(null), []);
  assert.deepEqual(parseVault("{"), []);
  assert.deepEqual(parseVault("[]"), []);
  assert.deepEqual(parseVault('{"v":1}'), []);
  assert.deepEqual(parseVault('{"v":1,"entries":"x"}'), []);
});

test("id・state を欠く控え、探索者の形をしていない state は読み飛ばす", () => {
  const json = JSON.stringify({
    v: 1,
    entries: [
      { name: "id無し", state: { profile: {} } },
      { id: "state無し", name: "x" },
      { id: "空state", name: "y", state: {} },
      { id: "ok", name: "正常", savedAt: "", state: { profile: {} } },
    ],
  });
  const out = parseVault(json);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "ok");
});

test("収容数を超える保存が残っていても読み出しでは捨てない", () => {
  // 捨ててから書き戻すと、上限が変わった将来に控えが黙って消える。
  const over = Array.from({ length: VAULT_CAPACITY + 2 }, (_, i) =>
    entry(`x${i}`),
  );
  assert.equal(parseVault(serializeVault(over)).length, VAULT_CAPACITY + 2);
});

test("同じ id が二重に残っていても棚には1件だけ載る", () => {
  const json = serializeVault([entry("dup", "一"), entry("dup", "二")]);
  const out = parseVault(json);
  assert.equal(out.length, 1);
  assert.equal(out[0].name, "一");
});

test("表示名は無名・空白のみでも文面が崩れない", () => {
  assert.equal(entryLabel(entry("a", "西野")), "西野");
  assert.equal(entryLabel(entry("a", "   ")), "名も無き調書");
  assert.equal(entryLabel(entry("a", "")), "名も無き調書");
});

test("収蔵日時は環境のロケール設定に依らず同じ並びで出る", () => {
  // 端末時刻での表示が仕様。ローカル時刻から作った ISO を読み戻して確かめる。
  const d = new Date(2026, 8, 14, 9, 5);
  assert.equal(formatSavedAt(d.toISOString()), "2026.09.14 09:05");
  // 月・日・時・分はいずれも2桁に揃える。
  const d2 = new Date(2026, 10, 3, 18, 42);
  assert.equal(formatSavedAt(d2.toISOString()), "2026.11.03 18:42");
});

test("空・不正な日時は表示しない（空文字）", () => {
  assert.equal(formatSavedAt(""), "");
  assert.equal(formatSavedAt("ではない"), "");
  assert.equal(formatSavedAt(undefined), "");
  assert.equal(formatSavedAt(null), "");
});
