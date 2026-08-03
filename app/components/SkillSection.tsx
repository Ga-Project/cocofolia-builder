import { Fragment } from "react";
import type { PointPool, SkillRow, StrMap } from "../lib/investigator";
import { PointMeter, SectionFrame } from "./ui";

interface Props {
  rows: SkillRow[];
  bases: StrMap;
  occ: StrMap;
  interest: StrMap;
  occPool: PointPool;
  interestPool: PointPool;
  shakeMeter: "occ" | "interest" | null;
  onBase: (name: string, value: string) => void;
  onOcc: (name: string, value: string) => void;
  onInterest: (name: string, value: string) => void;
}

/** 合計値の下線は振ったポイントが多いほど太くする（1〜2.5px）。 */
function underline(added: number): number {
  return Math.min(2.5, 1 + (added / 60) * 1.5);
}

/** §02 技能。カテゴリごとに、初期値（既定・編集可）＋職業P＋興味P＝合計。 */
export default function SkillSection({
  rows,
  bases,
  occ,
  interest,
  occPool,
  interestPool,
  shakeMeter,
  onBase,
  onOcc,
  onInterest,
}: Props) {
  // カテゴリの境目にだけ見出しを出すため、描画前に「この行で見出しを出すか」を決めておく
  // （描画式の中で外側変数を書き換えない＝副作用のない純粋な map にする）。
  let seen = "";
  const decorated = rows.map((row, i) => {
    const header = row.category !== seen ? row.category : null;
    seen = row.category;
    return { row, header, i };
  });

  return (
    <SectionFrame id="skills" no="02" title="技能">
      <p className="skills-note">
        初期値は6版の既定です。版・ハウスルールに合わせて編集できます（回避・母国語は能力値から自動算出）。
      </p>

      <div className="meters">
        <div
          id="meter-occ"
          className={shakeMeter === "occ" ? "meter-shake" : undefined}
        >
          <PointMeter poolLabel="職業技能P" warnLabel="職業P" pool={occPool} />
        </div>
        <div
          id="meter-interest"
          className={shakeMeter === "interest" ? "meter-shake" : undefined}
        >
          <PointMeter
            poolLabel="趣味技能P"
            warnLabel="趣味P"
            pool={interestPool}
          />
        </div>
      </div>

      <div className="skill-table" role="table" aria-label="技能一覧">
        <div className="skill-row skill-row--head" role="row">
          <span role="columnheader">技能</span>
          <span role="columnheader">初期</span>
          <span role="columnheader">職業P</span>
          <span role="columnheader">興味P</span>
          <span role="columnheader">合計</span>
        </div>

        {decorated.map(({ row, header, i }) => {
          const baseId = `base-${i}`;
          const occId = `occ-${i}`;
          const intId = `int-${i}`;
          const added = row.occ + row.interest;
          return (
            <Fragment key={row.name}>
              {header ? (
                <div className="skill-cat" role="rowheader">
                  {header}
                </div>
              ) : null}
              <div className="skill-row" role="row">
                <span className="skill-row__name" role="cell">
                  {row.name}
                </span>

                {row.isFormula ? (
                  <span
                    className="skill-row__base skill-row__base--auto"
                    role="cell"
                    title="能力値から自動"
                  >
                    {row.base}
                    <em>自動</em>
                  </span>
                ) : (
                  <span className="skill-row__base" role="cell">
                    <input
                      id={baseId}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      aria-label={`${row.name} の初期値`}
                      value={bases[row.name] ?? String(row.base)}
                      onChange={(e) => onBase(row.name, e.target.value)}
                    />
                  </span>
                )}

                <span className="skill-row__pts" role="cell">
                  <input
                    id={occId}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    aria-label={`${row.name} の職業技能ポイント`}
                    value={occ[row.name] ?? ""}
                    onChange={(e) => onOcc(row.name, e.target.value)}
                  />
                </span>

                <span className="skill-row__pts" role="cell">
                  <input
                    id={intId}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    aria-label={`${row.name} の興味技能ポイント`}
                    value={interest[row.name] ?? ""}
                    onChange={(e) => onInterest(row.name, e.target.value)}
                  />
                </span>

                <span
                  className="skill-row__total"
                  role="cell"
                  style={{ borderBottomWidth: `${underline(added)}px` }}
                >
                  {row.total}
                </span>
              </div>
            </Fragment>
          );
        })}
      </div>
    </SectionFrame>
  );
}
