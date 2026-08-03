// cocofolia-builder — 404。static export では out/404.html に書き出される（GitHub Pages 404）。
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 — コフォリアビルダー",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main style={{ padding: "48px 24px", maxWidth: 640, margin: "0 auto" }}>
      <h1>404</h1>
      <p>ページが見つかりません。</p>
      <Link href="/">ホームへ戻る</Link>
    </main>
  );
}
