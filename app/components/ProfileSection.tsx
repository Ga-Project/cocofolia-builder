import type { Profile } from "../lib/investigator";
import { SectionFrame } from "./ui";

interface Props {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
}

/** §03 プロフィール。探索者名は必須（コマ書き出しの署名）。 */
export default function ProfileSection({ profile, onChange }: Props) {
  return (
    <SectionFrame id="profile" no="03" title="プロフィール">
      <div className="profile-grid">
        <div className="field field--wide">
          <label className="field__label" htmlFor="profile-name">
            探索者名 <span className="field__req">必須</span>
          </label>
          <input
            id="profile-name"
            className="field__input"
            type="text"
            autoComplete="off"
            required
            aria-required="true"
            aria-label="探索者名"
            value={profile.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="profile-occupation">
            職業
          </label>
          <input
            id="profile-occupation"
            className="field__input"
            type="text"
            autoComplete="off"
            value={profile.occupation}
            onChange={(e) => onChange({ occupation: e.target.value })}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="profile-age">
            年齢
          </label>
          <input
            id="profile-age"
            className="field__input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={profile.age}
            onChange={(e) => onChange({ age: e.target.value })}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="profile-gender">
            性別
          </label>
          <input
            id="profile-gender"
            className="field__input"
            type="text"
            autoComplete="off"
            value={profile.gender}
            onChange={(e) => onChange({ gender: e.target.value })}
          />
        </div>

        <div className="field field--color">
          <label className="field__label" htmlFor="profile-color">
            コマの色
          </label>
          <span className="field__color-wrap">
            <input
              id="profile-color"
              className="field__color"
              type="color"
              aria-label="コマの色"
              value={profile.color}
              onChange={(e) => onChange({ color: e.target.value })}
            />
            <span className="field__color-code">
              {profile.color.toUpperCase()}
            </span>
          </span>
        </div>
      </div>
    </SectionFrame>
  );
}
