import { ABILITIES } from "../lib/coc6.mjs";
import type { AbilityKey } from "../lib/coc6.mjs";
import type { AbilityStrMap, Sheet } from "../lib/investigator";
import { SectionFrame } from "./ui";

interface Props {
  abilities: AbilityStrMap;
  sheet: Sheet;
  onChange: (key: AbilityKey, value: string) => void;
  onRoll: (key: AbilityKey) => void;
  onRollAll: () => void;
}

/** §01 能力値。タイプライター下線の入力欄と、そこから自動算出される二次値。 */
export default function AbilitySection({
  abilities,
  sheet,
  onChange,
  onRoll,
  onRollAll,
}: Props) {
  const { derived } = sheet;
  return (
    <SectionFrame id="abilities" no="01" title="能力値">
      <div className="ability-tools">
        <button type="button" className="ghost-btn" onClick={onRollAll}>
          🎲 全能力をロール
        </button>
        <p className="ability-tools__hint">
          3D6 などのダイスを自動で振ります。手入力での修正も可能です。
        </p>
      </div>

      <ul className="ability-list">
        {ABILITIES.map((a) => {
          const id = `ability-${a.key}`;
          return (
            <li key={a.key} className="ability-row">
              <label className="ability-row__label" htmlFor={id}>
                <span className="ability-row__key">{a.key}</span>
                <span className="ability-row__name">{a.label}</span>
              </label>
              <input
                id={id}
                className="ability-row__input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                aria-label={`${a.key}（${a.label}）  範囲 ${a.min}〜${a.max}`}
                title={`${a.roll.dice}D${a.roll.sides}${a.roll.plus ? `+${a.roll.plus}` : ""}（${a.min}〜${a.max}）`}
                value={abilities[a.key]}
                onChange={(e) => onChange(a.key, e.target.value)}
              />
              <button
                type="button"
                className="ability-row__roll"
                onClick={() => onRoll(a.key)}
                aria-label={`${a.key} をロール（${a.roll.dice}D${a.roll.sides}${
                  a.roll.plus ? `+${a.roll.plus}` : ""
                }）`}
              >
                🎲
              </button>
            </li>
          );
        })}
      </ul>

      <dl className="derived-panel" aria-label="能力値から自動算出される値">
        <div>
          <dt>HP</dt>
          <dd>{derived.hp}</dd>
        </div>
        <div>
          <dt>MP</dt>
          <dd>{derived.mp}</dd>
        </div>
        <div>
          <dt>SAN（初期／最大）</dt>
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
          <dt>回避</dt>
          <dd>{derived.dodge}</dd>
        </div>
        <div>
          <dt>母国語</dt>
          <dd>{derived.ownLanguage}</dd>
        </div>
        <div>
          <dt>ダメージ・ボーナス</dt>
          <dd>{derived.db}</dd>
        </div>
      </dl>
    </SectionFrame>
  );
}
