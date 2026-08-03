import type { Profile, Sheet } from "../lib/investigator";
import { ABILITIES } from "../lib/coc6.mjs";

interface Props {
  profile: Profile;
  sheet: Sheet;
  copied: boolean;
  /** 見出しの id（rail / bottom-sheet で重複しないよう呼び出し側が指定）。 */
  headingId: string;
}

type Tag = { text: string; kind: "danger" | "success" } | null;

function tagFor(sheet: Sheet, copied: boolean): Tag {
  // 配分超過は明確な誤りなので赤タグで示す。名前未入力だけでは赤にしない（CTA 側で理由提示）。
  if (!sheet.pointsOk) return { text: "未確定", kind: "danger" };
  if (copied && sheet.signed) return { text: "搬出済 ✓", kind: "success" };
  return null;
}

/**
 * 証拠カード（コマ・プレビュー）。看板機能なので、能力値・二次ステータスは
 * 名前の有無に関わらず常時ライブ表示する。未署名のプレースホルダは写真枠と
 * 名前キャプションだけに留める。
 */
export default function EvidenceCard({
  profile,
  sheet,
  copied,
  headingId,
}: Props) {
  const { signed, derived, abilities } = sheet;
  const tag = tagFor(sheet, copied);

  return (
    <figure
      className={`evidence${signed ? "" : " evidence--empty"}`}
      aria-labelledby={headingId}
    >
      <figcaption id={headingId} className="evidence__caption">
        証拠カード{" "}
        <span className="evidence__caption-sub">コマ・プレビュー</span>
      </figcaption>

      <div className="evidence__photo">
        <span
          className="evidence__color"
          style={{ backgroundColor: profile.color }}
          aria-hidden="true"
        />
        <div className="evidence__name-row">
          <span className="evidence__name-key">NAME</span>
          <span className="evidence__name-val">
            {signed ? profile.name : "―――――"}
          </span>
        </div>

        {signed ? (
          <p className="evidence__meta">
            {[
              profile.occupation,
              profile.age && `${profile.age}歳`,
              profile.gender,
            ]
              .filter(Boolean)
              .join(" ・ ") || "職業・年齢・性別 未記入"}
          </p>
        ) : (
          <p className="evidence__meta evidence__meta--placeholder">
            未署名の調書
          </p>
        )}

        <dl className="evidence__abilities">
          {ABILITIES.map((a) => (
            <div key={a.key} className="evidence__ability">
              <dt>{a.key}</dt>
              <dd>{abilities[a.key]}</dd>
            </div>
          ))}
        </dl>

        <dl className="evidence__derived">
          <div>
            <dt>HP</dt>
            <dd>{derived.hp}</dd>
          </div>
          <div>
            <dt>MP</dt>
            <dd>{derived.mp}</dd>
          </div>
          <div>
            <dt>SAN</dt>
            <dd>{derived.sanStart}</dd>
          </div>
          <div>
            <dt>幸運</dt>
            <dd>{derived.luck}</dd>
          </div>
          <div>
            <dt>アイデア</dt>
            <dd>{derived.idea}</dd>
          </div>
          <div>
            <dt>知識</dt>
            <dd>{derived.know}</dd>
          </div>
          <div>
            <dt>DB</dt>
            <dd>{derived.db}</dd>
          </div>
        </dl>
      </div>

      {tag ? (
        <p className={`evidence__tag evidence__tag--${tag.kind}`} role="status">
          {tag.text}
        </p>
      ) : (
        <p className="evidence__tag evidence__tag--idle">未搬出</p>
      )}
    </figure>
  );
}
