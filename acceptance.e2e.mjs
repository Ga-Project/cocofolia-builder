/**
 * コフォリアビルダー 受入E2E — コンソール check_items の機械実行版。
 * キーは check_items.key と一致させること（build-investigator / copy-koma /
 * restore-autosave / over-budget-warns / vault-keeps-three）。
 *
 * 方針: 実装内部を覗かず、利用者と同じ操作だけで判定する。
 */

const NAME = "#profile-name";
const COPY_LABEL = "ココフォリアにコピー";

/** 8能力を一括入力する（キー→値）。 */
async function fillAbilities(h, values) {
  for (const [key, value] of Object.entries(values)) {
    await h.fill(`#ability-${key}`, value);
  }
}

const SAMPLE = {
  STR: 13,
  CON: 13,
  POW: 14,
  DEX: 12,
  APP: 9,
  SIZ: 14,
  INT: 15,
  EDU: 16,
};

export const items = {
  /** 探索者を組み立てると、プレビュー（証拠カード）に名前と算出値が反映される */
  "build-investigator": async (h) => {
    await h.goto("/");
    await h.fill(NAME, "阿藤 快");
    await fillAbilities(h, SAMPLE);
    await h.fill("#occ-0", "20"); // 回避に職業Pを割り振る（配分内）
    await h.wait(200);
    await h.expectText("阿藤 快"); // 証拠カードに署名が出る
    await h.expectText("70"); // SAN=POW(14)×5=70 が算出される
    h.note("名前と算出値がプレビューに反映");
  },

  /** コマ形式のJSONをクリップボードにコピーできる */
  "copy-koma": async (h) => {
    // クリップボードは headless では実体を観測しづらいので、API 境界にダブルを置いて
    // 「何をコピーしようとしたか」を確定的に捕まえる（製品コードには触れない）。
    await h.page.evaluateOnNewDocument(() => {
      window.__copied = null;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (t) => {
            window.__copied = String(t);
          },
          readText: async () => window.__copied ?? "",
        },
      });
    });
    await h.goto("/");
    await h.fill(NAME, "赤峰 律");
    await fillAbilities(h, SAMPLE);
    await h.wait(200);
    await h.clickText(COPY_LABEL);
    await h.wait(500);
    await h.expectText("コピーしました");

    const copied = await h.page.evaluate(() => window.__copied || "");
    if (!copied) throw new Error("クリップボードにコマが入っていません");
    let koma;
    try {
      koma = JSON.parse(copied);
    } catch (e) {
      throw new Error(`コピー内容が JSON として不正: ${e.message}`);
    }
    if (koma.kind !== "character")
      throw new Error(`kind が character ではない: ${koma.kind}`);
    if (koma.data?.name !== "赤峰 律")
      throw new Error(`名前が一致しない: ${koma.data?.name}`);
    if (!Array.isArray(koma.data.params) || koma.data.params.length < 12) {
      throw new Error("params が不足");
    }
    if (copied.includes("\n"))
      throw new Error("コピー内容に生の改行が含まれる（ミニファイ違反）");
    h.note(`コマ ${copied.length}文字・kind=character・name=${koma.data.name}`);
  },

  /** 入力は自動保存され、再読み込み後に復元される */
  "restore-autosave": async (h) => {
    await h.goto("/");
    await h.fill(NAME, "記憶 太郎");
    await h.fill("#ability-POW", "13");
    await h.wait(700); // 自動保存(デバウンス300ms)を待つ
    await h.goto("/"); // 再読み込み
    await h.expectText("復元"); // 復元通知が出る
    const restoredName = await h.page.$eval(NAME, (e) => e.value);
    if (restoredName !== "記憶 太郎") {
      throw new Error(
        `名前が復元されていません（欄の値: ${restoredName || "空"}）`,
      );
    }
    h.note(`再読込後も「${restoredName}」を保持・復元通知あり`);
  },

  /** 技能ポイントの配分超過を色だけでなく文言でも警告する */
  "over-budget-warns": async (h) => {
    await h.goto("/");
    // EDU 未入力＝職業技能P予算0。そこへ職業Pを割り振ると超過する。
    await h.fill("#occ-0", "10");
    await h.wait(200);
    await h.expectText("配分超過");
    await h.expectText("職業P");
    h.note("職業P予算0に10割り振り→配分超過を文言で警告");
  },

  /** 保管庫: 控えを収めると再読み込み後も残り、収容数を超えて収められない */
  "vault-keeps-three": async (h) => {
    // 単体テストでは原理的に確かめられない「収める→リロード→残っている」を見る。
    const store = async (name) => {
      await h.fill(NAME, name);
      await fillAbilities(h, SAMPLE);
      await h.wait(200);
      await h.clickText("現在の調書を収める");
      await h.wait(300);
    };

    await h.goto("/");
    await store("保管 一郎");
    await h.expectText("保管しました");

    // 再読み込みしても棚に残っている（＝端末に保存されている）。
    await h.goto("/");
    await h.wait(400);
    await h.expectText("保管 一郎");

    // 収容数まで埋める。
    await store("保管 二郎");
    await store("保管 三郎");
    await h.wait(300);

    // 4通目は収められず、理由が画面に出る（黙って落とさない）。
    await h.fill(NAME, "保管 四郎");
    await h.wait(200);
    await h.clickText("現在の調書を収める");
    await h.wait(300);
    await h.expectText("満杯");

    const shelved = await h.page.evaluate(() => {
      const raw = localStorage.getItem("cocofolia:vault");
      return raw ? JSON.parse(raw).entries.length : 0;
    });
    if (shelved !== 3) {
      throw new Error(`棚に残った控えが3通ではない（${shelved}通）`);
    }
    h.note("収める→再読込で残存・4通目は満杯として拒否・保存は3通");
  },
};

/**
 * デザイン確認用の画面（受入の合否には関与しない）。
 * main-populated は「探索者を作り終えてプレビューが埋まった状態」を作る。
 */
export const designStates = {
  "main-populated": async (h) => {
    await h.goto("/");
    await h.fill(NAME, "阿藤 快");
    await h.fill("#profile-occupation", "私立探偵");
    await h.fill("#profile-age", "31");
    await fillAbilities(h, SAMPLE);
    await h.fill("#occ-11", "60"); // 目星などに職業Pを割り振る
    await h.fill("#occ-9", "40");
    await h.wait(300);
  },
  "vault-filled": async (h) => {
    await h.goto("/");
    for (const name of ["阿藤 快", "赤峰 律"]) {
      await h.fill(NAME, name);
      await fillAbilities(h, SAMPLE);
      await h.wait(200);
      await h.clickText("現在の調書を収める");
      await h.wait(300);
    }
    await h.wait(200);
  },
  dark: async (h) => {
    await h.goto("/");
    // マウント後（aria-pressed が付与された後）にトグルを押す。押下前は実テーマが未確定。
    await h.page
      .waitForFunction(
        () =>
          document
            .querySelector(".theme-toggle")
            ?.getAttribute("aria-pressed") !== null,
        { timeout: 5000 },
      )
      .catch(() => {});
    await h.click(".theme-toggle"); // ラベル非依存でテーマトグルを押す（明→暗）
    await h.wait(300);
  },
};
