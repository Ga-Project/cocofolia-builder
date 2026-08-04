import type { Metadata } from "next";
import type { ReactNode } from "react";
import { absoluteUrl } from "./lib/site.mjs";
import "./globals.css";

const title = "コフォリアビルダー — CoC探索者→ココフォリアのコマ書き出し";
const description =
  "クトゥルフ神話TRPG(6版)の探索者をブラウザで作り、ココフォリアのコマ形式でコピーして手入力ゼロで取り込めます。ブラウザ内だけで動く無料ツール。";
const ogAlt =
  "コフォリアビルダー — CoC6版の探索者票を組み、8能力ごとココフォリアのコマ形式で搬出できるブラウザツール";

export const metadata: Metadata = {
  metadataBase: new URL(absoluteUrl("/")),
  title,
  description,
  applicationName: "コフォリアビルダー",
  alternates: { canonical: absoluteUrl("/") },
  openGraph: {
    title,
    description,
    url: absoluteUrl("/"),
    type: "website",
    locale: "ja_JP",
    siteName: "コフォリアビルダー",
    images: [
      { url: absoluteUrl("/og.png"), width: 1200, height: 630, alt: ogAlt },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [absoluteUrl("/og.png")],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        {/* テーマのちらつき防止: 保存済みテーマを描画前に html へ適用する。 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("cocofolia:theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();`,
          }}
        />
        <a className="skip-link" href="#main">
          本文へスキップ
        </a>
        {/* アクセス解析（cookieless・秘密キー不要）: 全プロダクト共通の単一 GoatCounter サイト
            「ga-project」に集約する。製品ごとの数値は path（/cocofolia-builder/）で区別される。 */}
        <script
          data-goatcounter="https://ga-project.goatcounter.com/count"
          async
          src="//gc.zgo.at/count.js"
        />
        {children}
      </body>
    </html>
  );
}
