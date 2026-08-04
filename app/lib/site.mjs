// site.mjs — 公開先の場所。canonical と OGP の絶対 URL が同じ値を見るための単一の出どころ。
//
// サブパス配信（ga-project.github.io/cocofolia-builder/）ではビルド時に basePath が注入される。
// canonical / og:image がこれを取りこぼすと実在しない URL を宣言することになるので、同じ定数から組む。

/** ビルド時に注入されるサブパス（未設定ならルート配信）。 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** 公開先のオリジン。 */
export const SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://ga-project.github.io";

/** 絶対 URL を組み立てる。 */
export function absoluteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${BASE_PATH}${normalized}`;
}
