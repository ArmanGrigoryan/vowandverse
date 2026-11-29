import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Thanks({ params, searchParams }: PageProps<"/[lang]/contact/thanks">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const no = String(Array.isArray(sp.no) ? sp.no[0] : sp.no ?? "").replace(/\D/g, "").slice(0, 8);
  const day = String(Array.isArray(sp.d) ? sp.d[0] : sp.d ?? "");
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="display text-5xl">{d.thanks.title}</h1>
      <p className="mt-4 text-lg" role="status">{d.thanks.text}</p>
      {no && /^\d{4}-\d{2}-\d{2}$/.test(day) && <p className="mt-2 text-muted" data-testid="thanks-ref">{d.thanks.ref.replace("{no}", no).replace("{day}", day)}</p>}
      <Link href={`/${lang}/portfolio`} className="btn mt-8">{d.thanks.back}</Link>
    </div>
  );
}
