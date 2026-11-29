import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { Frame } from "@/components/Frame";
import { listAlbums } from "@/lib/studio";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

const CATS = ["WEDDING", "ELOPEMENT", "ENGAGEMENT"] as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/portfolio">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.portfolioTitle, description: d.meta.portfolioDesc, alternates: alternates(lang, "/portfolio") };
}

export default async function Portfolio({ params, searchParams }: PageProps<"/[lang]/portfolio">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.portfolio;
  const category = CATS.find((c) => c === sp.category);
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const { rows, pages, page: cur, total } = await listAlbums({ category, page });
  const href = (c: string | undefined, p: number) => `/${lang}/portfolio?${new URLSearchParams({ ...(c ? { category: c } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`.replace(/\?$/, "");
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <p className="eyebrow">{d.nav.portfolio}</p>
      <h1 className="display mt-2 text-5xl">{t.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{t.lead}</p>
      <nav aria-label={t.title} className="mt-8 flex flex-wrap gap-2">
        {[undefined, ...CATS].map((c) => (
          <Link key={c ?? "all"} href={href(c, 1)} aria-current={category === c ? "page" : undefined} className={`inline-flex min-h-[44px] items-center rounded-full border px-5 text-sm font-semibold ${category === c ? "border-charcoal bg-charcoal text-white" : "border-line bg-surface hover:border-brass"}`} data-testid={`filter-${c ?? "all"}`}>
            {c ? t[c] : t.all}
          </Link>
        ))}
      </nav>
      {total === 0 ? <p className="mt-10 text-muted" data-testid="empty">{t.empty}</p> : (
        <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3" data-testid="albums">
          {rows.map((a, i) => (
            <li key={a.id}>
              <Link href={`/${lang}/portfolio/${a.slug}`} className="lift block" data-testid="album-card" data-category={a.category}>
                <Frame palette={a.palette} tone={i % 4} shape="landscape" label={pick(a, "title", lang)} />
                <p className="eyebrow mt-3">{t[a.category]}</p>
                <h2 className="display text-2xl">{pick(a, "title", lang)}</h2>
                <p className="text-sm text-muted">{t.at.replace("{place}", a.location).replace("{year}", String(a.year))} · {t.photos.replace("{n}", String(a._count.photos))}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4" data-testid="pagination">
          {cur > 1 ? <Link className="btn btn-ghost" href={href(category, cur - 1)}>{t.prev}</Link> : <span />}
          <span className="text-sm text-muted">{t.page.replace("{p}", String(cur)).replace("{n}", String(pages))}</span>
          {cur < pages ? <Link className="btn btn-ghost" href={href(category, cur + 1)}>{t.next}</Link> : <span />}
        </nav>
      )}
      <p className="mt-10 text-xs text-muted">{d.home.sample}</p>
    </div>
  );
}
