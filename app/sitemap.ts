import type { MetadataRoute } from "next";
import { absoluteUrl } from "./lib/site.mjs";

// static export では sitemap は Route Handler として扱われるため、
// 静的であることを明示しないとビルド時に収集できない。
export const dynamic = "force-static";

/**
 * sitemap.xml。static export では out/sitemap.xml として書き出される。
 * 単一ページの製品なので入口はひとつだけ。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: absoluteUrl("/"),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
