import { forwardRef } from "react";
import { VAULT_CAPACITY, entryLabel, formatSavedAt } from "../lib/vault.mjs";
import type { VaultEntry } from "../lib/vault.mjs";
import { SectionFrame } from "./ui";

/** 棚の位置を示す符牒。収容数ぶん用意する。 */
const SLOT_MARKS = ["甲", "乙", "丙"];

const STORE_BLOCK_ID = "vault-store-block";

interface VaultSectionProps {
  entries: VaultEntry[];
  /** 読み込みが済んだか。未確定のあいだは棚の中身を断定しない。 */
  ready: boolean;
  /** この端末では保存できない（localStorage が使えない）。 */
  storageBlocked: boolean;
  /** 現在の調書を空き棚に収める。 */
  onStore: () => void;
  /** 棚の控えで現在の調書を置き換える。 */
  onRecall: (id: string) => void;
  /** 棚の控えを現在の調書で差し替える。 */
  onReplace: (id: string) => void;
  /** 棚から控えを外す。 */
  onDiscard: (id: string) => void;
  /** 現在の調書が署名済み（＝収められる状態）か。 */
  canStore: boolean;
  /** 収められない理由（未署名など）。 */
  storeBlockReason: string;
  /** 満杯の言い回し（トーストと同じものを使う）。 */
  fullReason: string;
}

/**
 * §05 保管庫。作成中の1通とは別に、完成した探索者を端末内へ最大 VAULT_CAPACITY 通
 * まで残す棚。
 *
 * 「収める」はセクションにひとつだけ置く。棚ごとにボタンを置くと、押した棚に入る
 * ように見えて実際は空いている先頭に入る（符牒と挙動が食い違う）。
 */
const VaultSection = forwardRef<HTMLButtonElement, VaultSectionProps>(
  function VaultSection(
    {
      entries,
      ready,
      storageBlocked,
      onStore,
      onRecall,
      onReplace,
      onDiscard,
      canStore,
      storeBlockReason,
      fullReason,
    },
    storeRef,
  ) {
    const full = entries.length >= VAULT_CAPACITY;
    // 棚は常に VAULT_CAPACITY 枠。前から詰めて、余りは空き棚として描く。
    // 収容数を超える控えが残っていた場合もその数だけ枠を出す（読めるのに
    // 画面に出ない＝取り出すことも消すこともできない控えを作らない）。
    const shown = Math.max(VAULT_CAPACITY, entries.length);
    const slots = Array.from({ length: shown }, (_, i) => entries[i] ?? null);
    const blocked = !canStore || full;
    const blockReason = full ? fullReason : storeBlockReason;

    return (
      <SectionFrame id="vault" no="05" title="保管庫">
        <p className="vault-note">
          調書を{VAULT_CAPACITY}
          通までこの端末に控えとして残せます。卓ごとに探索者を使い分けるときに、作成中の1通とは別に保管しておけます。控えはブラウザの中だけに置かれ、外部へ送信されません。
        </p>

        {/* ライブ領域は中身が変わる前から在ること。出現と同時に差し込むと
            読み上げが落ちる環境があるため、空のまま置いて文言だけ入れ替える。 */}
        <p className="vault-alert" role="status">
          {storageBlocked
            ? "⚠ この端末に控えを保存できませんでした。棚の変更はこのタブを閉じると元に戻ります。"
            : ""}
        </p>

        <div className="vault-tools">
          <button
            type="button"
            ref={storeRef}
            className="vault-btn vault-btn--store"
            onClick={onStore}
            aria-disabled={blocked}
            aria-describedby={blocked ? STORE_BLOCK_ID : undefined}
          >
            現在の調書を収める
          </button>
          <p className="vault-tools__reason" id={STORE_BLOCK_ID} role="status">
            {blocked ? blockReason : ""}
          </p>
        </div>

        <ul className="vault-shelf">
          {slots.map((entry, i) => {
            const mark = SLOT_MARKS[i] ?? String(i + 1);
            if (!entry) {
              return (
                <li key={`empty-${i}`} className="vault-slot vault-slot--empty">
                  <span className="vault-slot__mark" aria-hidden="true">
                    {mark}
                  </span>
                  <p className="vault-slot__vacant">
                    {ready ? "空棚" : "照合中"}
                  </p>
                </li>
              );
            }
            const when = formatSavedAt(entry.savedAt);
            const label = entryLabel(entry);
            return (
              <li key={entry.id} className="vault-slot">
                <span className="vault-slot__mark" aria-hidden="true">
                  {mark}
                </span>
                <h3 className="vault-slot__name">{label}</h3>
                {when ? (
                  <p className="vault-slot__when">
                    <span className="vault-slot__when-label">収蔵</span>
                    {when}
                  </p>
                ) : null}
                <div className="vault-slot__acts">
                  <button
                    type="button"
                    className="vault-btn vault-btn--recall"
                    onClick={() => onRecall(entry.id)}
                    aria-label={`${label} を取り出す`}
                  >
                    取り出す
                  </button>
                  <button
                    type="button"
                    className="vault-btn vault-btn--replace"
                    onClick={() => onReplace(entry.id)}
                    aria-label={`${label} を現在の調書で差し替える`}
                  >
                    差し替え
                  </button>
                  <button
                    type="button"
                    className="vault-btn vault-btn--discard"
                    onClick={() => onDiscard(entry.id)}
                    aria-label={`${label} を棚から破棄する`}
                  >
                    破棄
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </SectionFrame>
    );
  },
);

export default VaultSection;
