import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { Gallery } from "@/components/Gallery";
import { getAlbum } from "@/lib/studio";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/portfolio/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const a = await getAlbum(slug);
  if (!a) return {};
  const title = `${pick(a, "title", lang)} – Vow & Verse`;
  return { title, description: pick(a, "story", lang), alternates: alternates(lang, `/portfolio/${slug}`), openGraph: { title, description: pick(a, "story", lang) } };
}

export default async function AlbumPage({ params }: PageProps<"/[lang]/portfolio/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const a = await getAlbum(slug);
  if (!a) notFound();
  const d = await getDictionary(lang);
  const t = d.portfolio;
  const photos = a.photos.map((p) => ({ id: p.id, caption: pick(p, "caption", lang), shape: p.shape as "portrait" | "landscape" | "square", tone: p.tone }));
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <p><Link className="underline underline-offset-4" href={`/${lang}/portfolio`}>← {t.back}</Link></p>
      <p className="eyebrow mt-6">{t[a.category]} · {t.at.replace("{place}", a.location).replace("{year}", String(a.year))}</p>
      <h1 className="display mt-2 text-5xl md:text-6xl">{pick(a, "title", lang)}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{pick(a, "story", lang)}</p>
      <div className="mt-10">
        <Gallery photos={photos} palette={a.palette} labels={{ open: t.open, close: t.close, prev: t.prevPhoto, next: t.nextPhoto, dialog: t.dialog, counter: t.counter }} />
      </div>
      {a.testimonials.map((q) => (
        <figure key={q.id} className="mx-auto mt-14 max-w-3xl text-center">
          <blockquote className="display text-2xl italic">“{pick(q, "quote", lang)}”</blockquote>
          <figcaption className="mt-2 text-sm font-semibold text-brass">— {q.couple}</figcaption>
        </figure>
      ))}
      <div className="mt-14 text-center">
        <p className="display text-2xl">{t.askDate}</p>
        <Link href={`/${lang}/contact`} className="btn mt-4">{d.home.ctaDate}</Link>
      </div>
      <p className="mt-8 text-xs text-muted">{d.home.sample}</p>
    </div>
  );
}
