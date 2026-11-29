import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { locales, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

// Public pages only: home, portfolio, every published album, packages, FAQ, contact. Private areas and the thank-you page are excluded.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const albums = await db.album.findMany({ where: { published: true }, select: { slug: true } });
  const paths = ["", "/portfolio", "/packages", "/faq", "/contact", ...albums.map((a) => `/portfolio/${a.slug}`)];
  return paths.flatMap((p) =>
    locales.map((l) => ({
      url: `${siteUrl}/${l}${p}`,
      changeFrequency: "monthly" as const,
      priority: p === "" ? 1 : p.startsWith("/portfolio/") ? 0.6 : 0.8,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${siteUrl}/${x}${p}`])) },
    })),
  );
}
