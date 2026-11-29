import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { Frame } from "@/components/Frame";
import { PackageCard } from "@/components/PackageCard";
import { activePackages, featuredAlbums, publishedTestimonials } from "@/lib/studio";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: { absolute: d.meta.homeTitle },
    description: d.meta.homeDesc,
    alternates: alternates(lang),
    openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc },
  };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const h = d.home;
  const [albums, packages, testimonials] = await Promise.all([featuredAlbums(), activePackages(), publishedTestimonials()]);
  const ld = { "@context": "https://schema.org", "@type": "ProfessionalService", name: "Vow & Verse (demo studio)", description: d.meta.homeDesc, areaServed: "Belgium", serviceType: "Wedding photography" };
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
        <div>
          <p className="eyebrow">{h.kicker}</p>
          <h1 className="display mt-4 text-5xl md:text-7xl">{h.title}</h1>
          <p className="mt-6 max-w-xl text-lg text-muted">{h.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/${lang}/contact`} className="btn">{h.ctaDate}</Link>
            <Link href={`/${lang}/portfolio`} className="btn btn-ghost">{h.ctaWork}</Link>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-3" aria-hidden>
          <Frame palette="blush" tone={0} shape="portrait" label="" className="col-span-3" />
          <Frame palette="sage" tone={1} shape="square" label="" className="col-span-3 mt-10" />
          <Frame palette="gold" tone={2} shape="landscape" label="" className="col-span-4" />
          <Frame palette="dusk" tone={3} shape="portrait" label="" className="col-span-2 -mt-6" />
        </div>
      </section>
      <p className="mx-auto max-w-6xl px-4 text-xs text-muted">{h.sample}</p>

      <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="featured">
        <div className="flex items-end justify-between gap-4">
          <h2 id="featured" className="display text-3xl md:text-4xl">{h.featured}</h2>
          <Link href={`/${lang}/portfolio`} className="underline underline-offset-4">{h.allWork}</Link>
        </div>
        <ul className="mt-6 grid gap-6 md:grid-cols-3">
          {albums.map((a, i) => (
            <li key={a.id} className={i === 1 ? "md:mt-10" : ""}>
              <Link href={`/${lang}/portfolio/${a.slug}`} className="lift block" data-testid="featured-album">
                <Frame palette={a.palette} tone={i % 4} shape={i === 1 ? "portrait" : "landscape"} label={pick(a, "title", lang)} />
                <h3 className="display mt-3 text-2xl">{pick(a, "title", lang)}</h3>
                <p className="text-sm text-muted">{d.portfolio.at.replace("{place}", a.location).replace("{year}", String(a.year))} · {d.portfolio.photos.replace("{n}", String(a._count.photos))}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 bg-sand py-16" aria-labelledby="process">
        <div className="mx-auto max-w-6xl px-4">
          <h2 id="process" className="display text-3xl md:text-4xl">{h.processTitle}</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {([["step1", "step1d"], ["step2", "step2d"], ["step3", "step3d"]] as const).map(([t, x], i) => (
              <li key={t}>
                <span className="display text-5xl italic text-brass" aria-hidden>{i + 1}</span>
                <h3 className="display mt-2 text-2xl">{h[t]}</h3>
                <p className="mt-2 text-muted">{h[x]}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4" aria-labelledby="pk">
        <h2 id="pk" className="display text-3xl md:text-4xl">{h.packagesTitle}</h2>
        <ul className="mt-6 grid gap-6 md:grid-cols-3">
          {packages.map((p) => <li key={p.id}><PackageCard p={p} lang={lang} d={d} /></li>)}
        </ul>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto mt-20 max-w-4xl px-4" aria-labelledby="kind">
          <h2 id="kind" className="display text-3xl md:text-4xl">{h.testimonialsTitle}</h2>
          <ul className="mt-6 grid gap-8">
            {testimonials.map((t) => (
              <li key={t.id}>
                <figure>
                  <blockquote className="display text-2xl italic leading-snug md:text-3xl">“{pick(t, "quote", lang)}”</blockquote>
                  <figcaption className="mt-2 text-sm font-semibold text-brass">— {t.couple}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div className="rounded-lg bg-charcoal px-6 py-14 text-center text-[#f3ebdd] md:px-16">
          <h2 className="display text-3xl text-white md:text-5xl">{h.ctaTitle}</h2>
          <p className="mx-auto mt-3 max-w-xl">{h.ctaText}</p>
          <Link href={`/${lang}/contact`} className="btn mt-6 !bg-white !text-charcoal !border-white">{h.ctaDate}</Link>
        </div>
      </section>
    </div>
  );
}
