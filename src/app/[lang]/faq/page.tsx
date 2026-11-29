import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { publishedFaqs } from "@/lib/studio";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.faqTitle, description: d.meta.faqDesc, alternates: alternates(lang, "/faq") };
}

export default async function Faq({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const faqs = await publishedFaqs();
  // Structured data mirrors exactly what is visible on the page.
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: pick(f, "q", lang), acceptedAnswer: { "@type": "Answer", text: pick(f, "a", lang) } })) };
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <p className="eyebrow">{d.nav.faq}</p>
      <h1 className="display mt-2 text-5xl">{d.faq.title}</h1>
      <p className="mt-3 text-lg text-muted">{d.faq.lead} <Link href={`/${lang}/contact`} className="underline underline-offset-4">{d.nav.contact}</Link></p>
      <div className="mt-8 divide-y divide-line border-y border-line" data-testid="faq">
        {faqs.map((f) => (
          <details key={f.id} className="group py-4">
            <summary className="display flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-xl">
              {pick(f, "q", lang)}<span aria-hidden className="text-brass transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-muted">{pick(f, "a", lang)}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
