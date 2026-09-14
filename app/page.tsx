"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ABILITIES, rollAbility } from "./lib/coc6.mjs";
import type { AbilityKey } from "./lib/coc6.mjs";
import { buildKoma } from "./lib/cocofolia.mjs";
import {
  DEFAULT_COLOR,
  STORAGE_KEY,
  THEME_KEY,
  computeSheet,
  exportSkills,
  fromUnknown,
  initialState,
  parse,
  serialize,
} from "./lib/investigator";
import type { InvestigatorState, Profile } from "./lib/investigator";
import {
  VAULT_CAPACITY,
  VAULT_KEY,
  entryLabel,
  findEntry,
  parseVault,
  removeEntry,
  serializeVault,
  upsertEntry,
} from "./lib/vault.mjs";
import type { VaultEntry } from "./lib/vault.mjs";
import AbilitySection from "./components/AbilitySection";
import SkillSection from "./components/SkillSection";
import ProfileSection from "./components/ProfileSection";
import VaultSection from "./components/VaultSection";
import ConfirmDialog from "./components/ConfirmDialog";
import type { ConfirmRequest } from "./components/ConfirmDialog";
import EvidenceCard from "./components/EvidenceCard";
import {
  IndexTabs,
  RestoreNotice,
  SealButton,
  SectionFrame,
  ThemeToggle,
  Toast,
} from "./components/ui";
import type { IndexItem, ToastData } from "./components/ui";

type Theme = "light" | "dark";

const INDEX_ITEMS: IndexItem[] = [
  { id: "abilities", label: "能力値" },
  { id: "skills", label: "技能" },
  { id: "profile", label: "プロフィール" },
  { id: "export", label: "書き出し" },
  { id: "vault", label: "保管庫" },
];

/** 数値入力を数字のみ・最大3桁に整える。 */
const sanitizeNum = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 3);

const COPY_LABEL = "ココフォリアにコピー";
// §04 の搬出ゲートと同じ条件（署名の有無）なので、語彙も揃える。
const UNSIGNED_STORE_REASON = "未署名のため保管不可（探索者名を入力してください）";
// 満杯の言い回しは画面とトーストで同じものを使う。
const FULL_REASON = "保管庫が満杯です（差し替えるか破棄してください）";

/** 白紙の調書か（＝取り出しで失うものが無いか）。 */
function isPristine(state: InvestigatorState): boolean {
  const p = state.profile;
  if (p.name || p.occupation || p.age || p.gender) return false;
  // 色だけ変えた状態も「手を入れた」に数える（黙って捨てない）。
  if (p.color !== DEFAULT_COLOR) return false;
  if (Object.values(state.abilities).some((v) => v !== "")) return false;
  return [state.bases, state.occ, state.interest].every((m) =>
    Object.values(m).every((v) => v === ""),
  );
}

/** 控えの識別子。crypto が無い環境でも衝突しにくい値に落とす。 */
function newVaultId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
const UNSIGNED_REASON = "未署名のため搬出不可（探索者名を入力してください）";
const ABILITIES_REASON = "能力値が未入力です（8能力すべてを入力してください）";

export default function Home() {
  const [state, setState] = useState<InvestigatorState>(initialState);
  const [theme, setTheme] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);
  const [restored, setRestored] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [shakeMeter, setShakeMeter] = useState<"occ" | "interest" | null>(null);
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const [vault, setVault] = useState<VaultEntry[]>([]);
  const [vaultReady, setVaultReady] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [active, setActive] = useState("abilities");
  const [sheetOpen, setSheetOpen] = useState(false);
  const manualRef = useRef<HTMLTextAreaElement>(null);
  // 控えを破棄すると its <li> ごと消えるので、フォーカスをここへ戻す。
  const storeBtnRef = useRef<HTMLButtonElement>(null);

  const sheet = useMemo(() => computeSheet(state), [state]);

  /* -------- 初期化: 保存の復元とテーマの確定 -------- */
  useEffect(() => {
    try {
      const stored = parse(localStorage.getItem(STORAGE_KEY));
      if (stored) {
        setState(stored);
        setRestored(true);
      }
      setVault(parseVault(localStorage.getItem(VAULT_KEY)));
    } catch {
      // localStorage 自体が使えない（プライベートブラウズ・保存の全面ブロック等）。
      // 復元しないだけでなく、保管庫は「残せる」と約束できないので明示する。
      setStorageBlocked(true);
    }
    setVaultReady(true);
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") {
      setTheme(attr);
    } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
      setTheme("light");
    }
    setMounted(true);
  }, []);

  /* -------- 自動保存（デバウンス） -------- */
  useEffect(() => {
    if (!mounted) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, serialize(state));
      } catch {
        /* 保存不可でも操作は続行できる */
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [state, mounted]);

  /* -------- 入力が変わったら「搬出済」表示は解除 -------- */
  useEffect(() => {
    setCopied(false);
  }, [state]);

  /* -------- 通知の自動消去 -------- */
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!restored) return;
    const t = window.setTimeout(() => setRestored(false), 6000);
    return () => window.clearTimeout(t);
  }, [restored]);

  /* -------- スクロールに応じてインデックスタブの現在地を更新 -------- */
  useEffect(() => {
    const els = INDEX_ITEMS.map((it) => document.getElementById(it.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!("IntersectionObserver" in window) || els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  /* -------- 状態更新ハンドラ -------- */
  const setAbility = useCallback((key: AbilityKey, value: string) => {
    setState((s) => ({
      ...s,
      abilities: { ...s.abilities, [key]: sanitizeNum(value) },
    }));
  }, []);
  const rollOne = useCallback((key: AbilityKey) => {
    setState((s) => ({
      ...s,
      abilities: { ...s.abilities, [key]: String(rollAbility(key)) },
    }));
  }, []);
  const rollAll = useCallback(() => {
    setState((s) => {
      const abilities = { ...s.abilities };
      for (const a of ABILITIES) abilities[a.key] = String(rollAbility(a.key));
      return { ...s, abilities };
    });
  }, []);
  const setProfile = useCallback((patch: Partial<Profile>) => {
    setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  }, []);
  const setBase = useCallback((name: string, value: string) => {
    setState((s) => ({
      ...s,
      bases: { ...s.bases, [name]: sanitizeNum(value) },
    }));
  }, []);
  const setOcc = useCallback((name: string, value: string) => {
    setState((s) => ({ ...s, occ: { ...s.occ, [name]: sanitizeNum(value) } }));
  }, []);
  const setInterest = useCallback((name: string, value: string) => {
    setState((s) => ({
      ...s,
      interest: { ...s.interest, [name]: sanitizeNum(value) },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* 保存できなくても当セッションの見た目は切り替わる */
      }
      return next;
    });
  }, []);

  const handleDiscard = useCallback(() => {
    setConfirmReq({
      title: "現在の調書を破棄しますか",
      body: "いま開いている調書を捨てて新規に作り直します。この操作は取り消せません。",
      confirmLabel: "破棄する",
      onConfirm: () => {
        setState(initialState());
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* 消せなくても状態は初期化済み */
        }
        setRestored(false);
        setCopied(false);
        setManualCopy(null);
        setToast({ glyph: "◌", title: "新しい調書を作成しました" });
      },
    });
  }, []);

  /* -------- 保管庫（端末内の控え棚） -------- */

  // 棚の変更は利用者の明示操作なので、作成中の調書と違って即座に書き出す。
  // 書けたかどうかを返す：書けていないのに「保管しました」と伝えないため。
  const persistVault = useCallback((next: VaultEntry[]) => {
    setVault(next);
    try {
      localStorage.setItem(VAULT_KEY, serializeVault(next));
      return true;
    } catch {
      // 保存不可・容量超過。当セッションの棚は操作できるが、次回は残らない。
      setStorageBlocked(true);
      return false;
    }
  }, []);

  /** 書けた／書けなかったを同じ語彙で伝える（成功を騙らない）。 */
  const reportPersist = useCallback((ok: boolean, doneTitle: string) => {
    setToast(
      ok
        ? { glyph: "✓", title: doneTitle }
        : {
            glyph: "⚠",
            title: "この端末に保存できませんでした",
            // 原因は断定しない（保存の拒否と容量不足を区別できない）。
            // 失敗の結果も方向を決めつけず「元に戻る」と言う（収めた控えは
            // 残らないし、破棄した控えは戻ってくる）。
            sub: "棚の変更はこのタブを閉じると元に戻ります",
          },
    );
  }, []);

  // 現在の調書を棚に置ける形へ複写する。React の状態と参照を切るため
  // 直列化を一度通す（後から調書を編集しても控えが道連れにならない）。
  const snapshot = useCallback(
    (id: string): VaultEntry => ({
      id,
      name: state.profile.name.trim(),
      savedAt: new Date().toISOString(),
      state: JSON.parse(serialize(state)) as Record<string, unknown>,
    }),
    [state],
  );

  const handleStore = useCallback(() => {
    if (!sheet.signed) {
      setToast({ glyph: "⚠", title: UNSIGNED_STORE_REASON });
      return;
    }
    const res = upsertEntry(vault, snapshot(newVaultId()), VAULT_CAPACITY);
    if (!res.ok) {
      setToast({ glyph: "⚠", title: FULL_REASON });
      return;
    }
    reportPersist(persistVault(res.entries), "調書を保管しました");
  }, [sheet.signed, vault, snapshot, persistVault, reportPersist]);

  const handleRecall = useCallback(
    (id: string) => {
      const entry = findEntry(vault, id);
      if (!entry) return;
      const recalled = fromUnknown(entry.state);
      // 形は控えでも中身が空なら取り出さない。素通しすると、同意済みの確認を
      // 経て現在の作業が白紙で上書きされる。
      if (!recalled || isPristine(recalled)) {
        setToast({
          glyph: "⚠",
          title: "控えを読み出せませんでした",
          sub: "保存が壊れている可能性があります",
        });
        return;
      }
      const label = entryLabel(entry);
      const apply = () => {
        setState(recalled);
        setRestored(false);
        setManualCopy(null);
        setToast({ glyph: "◎", title: `「${label}」を取り出しました` });
      };
      // 現在の調書が白紙なら失うものが無い＝確認で邪魔をしない。
      if (isPristine(state)) {
        apply();
        return;
      }
      setConfirmReq({
        title: `「${label}」を取り出しますか`,
        body: "いま開いている調書は置き換わります。保管していない変更は戻せません。",
        confirmLabel: "取り出す",
        onConfirm: apply,
      });
    },
    [vault, state],
  );

  const handleReplaceEntry = useCallback(
    (id: string) => {
      const entry = findEntry(vault, id);
      if (!entry) return;
      if (!sheet.signed) {
        setToast({ glyph: "⚠", title: UNSIGNED_STORE_REASON });
        return;
      }
      const label = entryLabel(entry);
      setConfirmReq({
        title: `「${label}」を差し替えますか`,
        body: "棚の控えを、いま開いている調書で上書きします。元の控えは戻せません。",
        confirmLabel: "差し替える",
        onConfirm: () => {
          const res = upsertEntry(vault, snapshot(id), VAULT_CAPACITY);
          if (!res.ok) {
            setToast({ glyph: "⚠", title: FULL_REASON });
            return;
          }
          reportPersist(persistVault(res.entries), "控えを差し替えました");
        },
      });
    },
    [vault, sheet.signed, snapshot, persistVault, reportPersist],
  );

  const handleDiscardEntry = useCallback(
    (id: string) => {
      const entry = findEntry(vault, id);
      if (!entry) return;
      const label = entryLabel(entry);
      setConfirmReq({
        title: `「${label}」を破棄しますか`,
        body: "棚から取り除きます。この操作は取り消せません。",
        confirmLabel: "破棄する",
        onConfirm: () => {
          const ok = persistVault(removeEntry(vault, id));
          // 破棄した棚ごと消えるため、フォーカスが body へ落ちないよう戻す。
          storeBtnRef.current?.focus();
          reportPersist(ok, "控えを破棄しました");
        },
      });
    },
    [vault, persistVault, reportPersist],
  );

  const handleCopy = useCallback(async () => {
    // 静的ブロッカー（未署名 / 能力値未入力）はボタンが aria-disabled＋理由表示なので何もしない
    if (!sheet.signed || !sheet.abilitiesComplete) return;
    if (!sheet.pointsOk) {
      const which = sheet.occPool.over ? "occ" : "interest";
      document
        .getElementById(`meter-${which}`)
        ?.scrollIntoView({ block: "center" });
      setShakeMeter(which);
      window.setTimeout(() => setShakeMeter(null), 600);
      setToast({
        glyph: "⚠",
        title: "配分を確定してください",
        sub: "技能ポイントが超過しています",
      });
      return;
    }
    const koma = buildKoma({
      name: state.profile.name.trim(),
      occupation: state.profile.occupation.trim(),
      age: state.profile.age.trim(),
      gender: state.profile.gender.trim(),
      color: state.profile.color,
      abilities: sheet.abilities,
      skills: exportSkills(sheet.rows),
    });
    const json = JSON.stringify(koma);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
        setManualCopy(null);
        setCopied(true);
        setToast({
          glyph: "✓",
          title: "調書をコピーしました",
          sub: "クリップボード → ココフォリアに貼り付け",
        });
        return;
      }
      throw new Error("clipboard unavailable");
    } catch {
      // クリップボードが使えない/拒否された場合は手動コピー欄を出す
      setManualCopy(json);
      setToast({
        glyph: "✎",
        title: "手動でコピーしてください",
        sub: "下の枠の内容を全選択してコピー",
      });
      window.setTimeout(() => {
        manualRef.current?.focus();
        manualRef.current?.select();
      }, 0);
    }
  }, [sheet, state.profile]);

  // 静的ブロッカー（未署名 / 能力値未入力）。配分超過はここに含めない（押下でメーターへ誘導）。
  const blockReason = !sheet.signed
    ? UNSIGNED_REASON
    : !sheet.abilitiesComplete
      ? ABILITIES_REASON
      : undefined;
  const copyDisabled = blockReason !== undefined;

  return (
    <div className="dossier">
      <header className="dossier-bar">
        <div className="dossier-bar__inner">
          <span className="case-plate">
            CASE<span className="case-plate__no"> №6-ΘΔ</span>
          </span>
          <h1 className="dossier-title">禁断の調書</h1>
          <ThemeToggle theme={theme} onToggle={toggleTheme} ready={mounted} />
        </div>
        <span className="dossier-bar__redaction" aria-hidden="true" />
      </header>

      {restored ? (
        <RestoreNotice
          onDiscard={handleDiscard}
          onClose={() => setRestored(false)}
        />
      ) : null}

      <div className="dossier-body">
        <IndexTabs items={INDEX_ITEMS} active={active} />

        <main id="main" className="case-file" tabIndex={-1}>
          <p className="case-file__lede">
            探索者を組み立て、ココフォリアの「コマ」としてコピーします。入力はこの端末の中だけに保存され、外部へ送信されません。
          </p>

          <AbilitySection
            abilities={state.abilities}
            sheet={sheet}
            onChange={setAbility}
            onRoll={rollOne}
            onRollAll={rollAll}
          />

          <SkillSection
            rows={sheet.rows}
            bases={state.bases}
            occ={state.occ}
            interest={state.interest}
            occPool={sheet.occPool}
            interestPool={sheet.interestPool}
            shakeMeter={shakeMeter}
            onBase={setBase}
            onOcc={setOcc}
            onInterest={setInterest}
          />

          <ProfileSection profile={state.profile} onChange={setProfile} />

          <SectionFrame id="export" no="04" title="書き出し">
            <p className="export-note">
              下のボタンでコマ形式のJSONをクリップボードにコピーし、ココフォリアの盤面に貼り付けてください。能力値・技能・SAN値チェックなどのダイスコマンドが自動で入ります。
            </p>
            {manualCopy ? (
              <div className="manual-copy">
                <label
                  className="manual-copy__label"
                  htmlFor="manual-copy-area"
                >
                  手動コピー用（全選択してコピー）
                </label>
                <textarea
                  id="manual-copy-area"
                  ref={manualRef}
                  className="manual-copy__area"
                  readOnly
                  rows={4}
                  value={manualCopy}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
            ) : null}
          </SectionFrame>

          <VaultSection
            ref={storeBtnRef}
            entries={vault}
            ready={vaultReady}
            storageBlocked={storageBlocked}
            onStore={handleStore}
            onRecall={handleRecall}
            onReplace={handleReplaceEntry}
            onDiscard={handleDiscardEntry}
            canStore={sheet.signed}
            storeBlockReason={UNSIGNED_STORE_REASON}
            fullReason={FULL_REASON}
          />
        </main>

        <aside className="rail" aria-label="コマ・プレビューと書き出し">
          <div className="rail__sticky">
            <EvidenceCard
              profile={state.profile}
              sheet={sheet}
              copied={copied}
              headingId="evi-rail"
            />
            <SealButton
              id="copy-main"
              label={COPY_LABEL}
              onClick={handleCopy}
              disabled={copyDisabled}
              disabledReason={blockReason}
            />
          </div>
        </aside>
      </div>

      {/* スマホ幅: 画面下のピークバー。タップで全プレビューを開く。 */}
      <div className={`bottom-sheet${sheetOpen ? " bottom-sheet--open" : ""}`}>
        <div className="bottom-sheet__peek">
          <button
            type="button"
            className="bottom-sheet__toggle"
            aria-expanded={sheetOpen}
            aria-controls="bottom-sheet-body"
            onClick={() => setSheetOpen((v) => !v)}
          >
            <span className="bottom-sheet__peek-name">
              {sheet.signed ? state.profile.name : "未署名の調書"}
            </span>
            <span className="bottom-sheet__peek-caret" aria-hidden="true">
              {sheetOpen ? "▼" : "▲"}
            </span>
          </button>
          <button
            type="button"
            className="bottom-sheet__copy"
            onClick={handleCopy}
            aria-disabled={copyDisabled}
          >
            <span className="bottom-sheet__copy-glyph" aria-hidden="true">
              ✦
            </span>
            コピー
          </button>
        </div>
        <div
          id="bottom-sheet-body"
          className="bottom-sheet__body"
          hidden={!sheetOpen}
        >
          <EvidenceCard
            profile={state.profile}
            sheet={sheet}
            copied={copied}
            headingId="evi-sheet"
          />
          {blockReason ? (
            <p className="bottom-sheet__reason">{blockReason}</p>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        request={confirmReq}
        onClose={() => setConfirmReq(null)}
      />

      <Toast data={toast} />

      <footer className="dossier-foot">
        <p>
          クトゥルフ神話TRPG(6版)の探索者作成支援ツール（非公式・ファンメイド）。すべての処理はブラウザ内で完結します。
        </p>
      </footer>
    </div>
  );
}
