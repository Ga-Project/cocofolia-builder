// vault.mjs の型定義。

/** 棚に収めた探索者1通分の控え。state は投入時の探索者状態をそのまま保持する。 */
export interface VaultEntry {
  id: string;
  /** 収めた時点の探索者名（一覧の見出しに使う）。 */
  name: string;
  /** 収めた日時（ISO 8601）。空文字は日時不明。 */
  savedAt: string;
  /** 探索者状態。取り出し時に investigator の解釈器へ通す。 */
  state: Record<string, unknown>;
}

export type UpsertResult =
  | { ok: true; entries: VaultEntry[] }
  | { ok: false; entries: VaultEntry[]; reason: "full" };

export const VAULT_KEY: string;
export const VAULT_CAPACITY: number;

export function isVaultFull(entries: VaultEntry[], capacity?: number): boolean;
export function findEntry(entries: VaultEntry[], id: string): VaultEntry | null;
export function entryLabel(entry: VaultEntry): string;
export function upsertEntry(
  entries: VaultEntry[],
  entry: VaultEntry,
  capacity?: number,
): UpsertResult;
export function removeEntry(entries: VaultEntry[], id: string): VaultEntry[];
export function serializeVault(entries: VaultEntry[]): string;
export function parseVault(json: string | null): VaultEntry[];
/** 不正・欠落した値も受けるため、実装に合わせて広く取る。 */
export function formatSavedAt(iso: string | null | undefined): string;
