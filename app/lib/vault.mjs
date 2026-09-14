// コフォリアビルダー — 保管庫（この端末に残す探索者の棚）の純粋ロジック。
//
// 「作成中の1通」は STORAGE_KEY 側で自動保存されるが、卓ごとに探索者を
// 使い分けるプレイヤーは複数通を残しておきたい。保管庫はそのための棚。
//
// ここは React にも localStorage にも時計にも触れない純関数に徹する
// （node --test でそのまま検証できる）。
//
// 収容数は呼び出し側から渡せるようにしてある。既定は VAULT_CAPACITY だが、
// 「読み出しでは絶対に減らさない」のが要点で、上限を超える保存が残っていても
// parseVault は捨てない。捨ててから書き戻すと、上限が変わった将来に
// 控えが黙って消える経路ができてしまう。表示の打ち切りは UI 側の仕事。

export const VAULT_KEY = "cocofolia:vault";

/** 棚に収められる控えの数（既定）。 */
export const VAULT_CAPACITY = 3;

/** 棚が満杯か。 */
export function isVaultFull(entries, capacity = VAULT_CAPACITY) {
  return entries.length >= capacity;
}

/** id が一致する控えを返す（無ければ null）。 */
export function findEntry(entries, id) {
  return entries.find((e) => e.id === id) ?? null;
}

/** 控えの表示名（無名でも文面が崩れないようにする）。 */
export function entryLabel(entry) {
  const name = typeof entry?.name === "string" ? entry.name.trim() : "";
  return name === "" ? "名も無き調書" : name;
}

/**
 * 控えを収める。既存 id と一致すれば差し替え、しなければ末尾に追加する。
 * 満杯で新規追加しようとした場合は追加せず ok:false を返す（呼び出し側が通知する）。
 */
export function upsertEntry(entries, entry, capacity = VAULT_CAPACITY) {
  const at = entries.findIndex((e) => e.id === entry.id);
  if (at >= 0) {
    const next = entries.slice();
    next[at] = entry;
    return { ok: true, entries: next };
  }
  if (isVaultFull(entries, capacity)) {
    return { ok: false, entries, reason: "full" };
  }
  return { ok: true, entries: entries.concat(entry) };
}

/** 控えを棚から外す（無い id は何もしない）。 */
export function removeEntry(entries, id) {
  return entries.filter((e) => e.id !== id);
}

/* -------------------------------------------------- 直列化（防御的） */

const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * 1件の控えとして成立しているかを見て、正規化した控えを返す（駄目なら null）。
 *
 * state の中身（能力値や技能の一つ一つ）は解釈せず、投入側の解釈器に任せる。
 * ただし「探索者の状態らしさ」だけは見る。ここを素通しにすると、中身が壊れた
 * 控えを取り出したときに空の調書で現在の作業を上書きしてしまう。
 */
function normalizeEntry(v) {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || v.id === "") return null;
  if (!isRecord(v.state)) return null;
  if (!isRecord(v.state.profile) && !isRecord(v.state.abilities)) return null;
  const name = typeof v.name === "string" ? v.name : "";
  const savedAt = typeof v.savedAt === "string" ? v.savedAt : "";
  return { id: v.id, name, savedAt, state: v.state };
}

export function serializeVault(entries) {
  return JSON.stringify({ v: 1, entries });
}

/**
 * 保存文字列を控えの配列へ。壊れていれば空の棚を返す（画面は落とさない）。
 * 読めた控えは収容数を超えていても捨てない（上の注記を参照）。
 */
export function parseVault(json) {
  if (!json) return [];
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!isRecord(data) || !Array.isArray(data.entries)) return [];
  const out = [];
  for (const raw of data.entries) {
    const entry = normalizeEntry(raw);
    // 同じ id が二重に残っていても棚には1つだけ置く。
    if (entry && !out.some((e) => e.id === entry.id)) out.push(entry);
  }
  return out;
}

/* -------------------------------------------------- 表示用 */

/**
 * 収めた日時を「YYYY.MM.DD HH:mm」に整える。閲覧者の端末時刻で読む。
 *
 * 書式を固定にしてあるのは、実行環境のロケール設定によって表示が揺れないため
 * （日付の並び順が環境任せにならない）。時刻そのものは端末のタイムゾーンで
 * 解釈されるので、別のタイムゾーンで開けば表示は変わる。控えは利用者の端末に
 * しか無く、描画もマウント後なので、これは意図どおり。
 *
 * 空・不正な値は空文字（＝日時を出さない）。
 */
export function formatSavedAt(iso) {
  if (typeof iso !== "string" || iso === "") return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}`
  );
}
