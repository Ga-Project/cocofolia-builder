import type { ReactNode } from "react";
import type { PointPool } from "../lib/investigator";

/* ------------------------------------------------------------------ 装飾 */

/** 墨消し（redaction）バー。セクション見出しの末尾や仕切りに使う。 */
export function Redaction({ className }: { className?: string }) {
  return (
    <span
      className={`redaction${className ? " " + className : ""}`}
      aria-hidden="true"
    />
  );
}

/* ------------------------------------------------------------------ セクション枠 */

interface SectionFrameProps {
  id: string;
  no: string;
  title: string;
  children: ReactNode;
}

/** §NN プレート + 押印風タイトル + 末尾の墨消しバーを持つ二重罫の圧枠。 */
export function SectionFrame({ id, no, title, children }: SectionFrameProps) {
  return (
    <section id={id} className="case-section" aria-labelledby={`${id}-title`}>
      <div className="case-section__frame">
        <div className="case-section__head">
          <span className="case-section__no">§{no}</span>
          <h2 id={`${id}-title`} className="case-section__title">
            {title}
          </h2>
          <Redaction className="case-section__rule" />
        </div>
        {children}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ テーマ切替 */

interface ThemeToggleProps {
  theme: "light" | "dark";
  onToggle: () => void;
  /** マウント後（実テーマ確定後）に true。ハイドレーション不整合を避けるため
   *  未確定のあいだはラベル/aria-pressed を確定させない。 */
  ready: boolean;
}

export function ThemeToggle({ theme, onToggle, ready }: ThemeToggleProps) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-pressed={ready ? isDark : undefined}
      onClick={onToggle}
      title="表示テーマを切り替える"
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        ◐
      </span>
      <span className="theme-toggle__label">
        {ready ? (isDark ? "暗い表示" : "明るい表示") : "表示"}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ 配分メーター */

interface PointMeterProps {
  poolLabel: string;
  /** 超過警告文に使う短い名前（例: 職業P）。 */
  warnLabel: string;
  pool: PointPool;
}

/** 職業技能P / 趣味技能P の配分メーター。超過は色＋ハッチ＋文言の三重で示す。 */
export function PointMeter({ poolLabel, warnLabel, pool }: PointMeterProps) {
  const pct =
    pool.budget > 0
      ? Math.min(100, (pool.used / pool.budget) * 100)
      : pool.used > 0
        ? 100
        : 0;
  return (
    <div className={`meter${pool.over ? " meter--over" : ""}`}>
      <div className="meter__head">
        <span className="meter__label">{poolLabel}</span>
        <span className="meter__count">
          残り {pool.remaining} / 合計 {pool.budget}
        </span>
      </div>
      <div
        className="meter__track"
        role="meter"
        aria-label={`${poolLabel}の使用量`}
        aria-valuenow={pool.used}
        aria-valuemin={0}
        aria-valuemax={pool.budget}
        aria-valuetext={`${pool.used} / ${pool.budget} 使用`}
      >
        <span className="meter__fill" style={{ width: `${pct}%` }} />
      </div>
      {pool.over ? (
        <p className="meter__warn" role="alert">
          ⚠ 配分超過（{warnLabel}：{pool.remaining}）
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ 蝋封ボタン */

interface SealButtonProps {
  id?: string;
  label: string;
  onClick: () => void;
  /** 未署名などで搬出できないとき true。理由を note に出す。 */
  disabled: boolean;
  disabledReason?: string;
  shaking?: boolean;
}

/** 主要アクション（ココフォリアにコピー）の蝋封／ラバースタンプ風ボタン。 */
export function SealButton({
  id,
  label,
  onClick,
  disabled,
  disabledReason,
  shaking,
}: SealButtonProps) {
  return (
    <div className="seal">
      <button
        id={id}
        type="button"
        className={`seal__btn${shaking ? " seal__btn--shake" : ""}`}
        onClick={onClick}
        aria-disabled={disabled}
      >
        <span className="seal__glyph" aria-hidden="true">
          ✦
        </span>
        {label}
      </button>
      {disabled && disabledReason ? (
        <p className="seal__note" role="status">
          {disabledReason}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ トースト */

export interface ToastData {
  title: string;
  sub?: string;
  glyph: string;
}

export function Toast({ data }: { data: ToastData | null }) {
  if (!data) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast__glyph" aria-hidden="true">
        {data.glyph}
      </span>
      <div>
        <p className="toast__title">{data.title}</p>
        {data.sub ? <p className="toast__sub">{data.sub}</p> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 復元通知 */

interface RestoreNoticeProps {
  onDiscard: () => void;
  onClose: () => void;
}

export function RestoreNotice({ onDiscard, onClose }: RestoreNoticeProps) {
  return (
    <div className="restore" role="status" aria-live="polite">
      <span className="restore__mark" aria-hidden="true">
        ◷
      </span>
      <span className="restore__text">前回の調書を復元しました</span>
      <button type="button" className="restore__discard" onClick={onDiscard}>
        破棄して新規作成
      </button>
      <button
        type="button"
        className="restore__close"
        onClick={onClose}
        aria-label="この通知を閉じる"
      >
        ×
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ インデックスタブ */

export interface IndexItem {
  id: string;
  label: string;
}

interface IndexTabsProps {
  items: IndexItem[];
  active: string;
}

/** セクションへ飛ぶインデックスタブ（PC=縦帯 / 狭幅=横スクロール帯）。 */
export function IndexTabs({ items, active }: IndexTabsProps) {
  return (
    <nav className="index-tabs" aria-label="調書の目次">
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className="index-tabs__tab"
              aria-current={active === it.id ? "true" : undefined}
            >
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
