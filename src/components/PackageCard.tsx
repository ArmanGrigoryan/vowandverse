import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { formatPrice, pick, type Lang } from "@/lib/site";

type Pk = { id: string; priceCents: number; hours: number; featured: boolean; includesEn: string[]; includesNl: string[]; includesFr: string[]; nameEn: string; nameNl: string; nameFr: string; blurbEn: string; blurbNl: string; blurbFr: string };

export function PackageCard({ p, lang, d, full = false, level = 3 }: { p: Pk; lang: Lang; d: Dictionary; full?: boolean; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  const Sub = level === 2 ? "h3" : "h4";
  const includes = (lang === "en" ? p.includesEn : lang === "nl" ? p.includesNl : p.includesFr);
  return (
    <article className={`card flex h-full flex-col ${p.featured ? "border-brass ring-1 ring-brass" : ""}`} data-testid="package" data-featured={p.featured ? "1" : "0"}>
      {p.featured && <p className="eyebrow">{d.packages.popular}</p>}
      <H className="display mt-1 text-2xl">{pick(p, "name", lang)}</H>
      <p className="mt-1 text-muted">{pick(p, "blurb", lang)}</p>
      <p className="display mt-4 text-4xl" data-testid="package-price">{formatPrice(p.priceCents, lang)}</p>
      <p className="text-sm text-muted">{d.packages.hours.replace("{h}", String(p.hours))}</p>
      {full && (
        <>
          <Sub className="mt-4 text-sm font-bold uppercase tracking-wider">{d.packages.includes}</Sub>
          <ul className="mt-2 grid gap-1 text-sm">
            {includes.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="text-brass">✓</span>{x}</li>)}
          </ul>
        </>
      )}
      <div className="mt-auto pt-5">
        <Link href={`/${lang}/contact?package=${p.id}#form`} className={`btn ${p.featured ? "" : "btn-ghost"} w-full`}>{d.packages.choose}</Link>
      </div>
    </article>
  );
}
