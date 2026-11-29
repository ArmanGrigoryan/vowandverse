import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { PackageCard } from "@/components/PackageCard";
import { activePackages } from "@/lib/studio";
import { alternates } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/packages">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.packagesTitle, description: d.meta.packagesDesc, alternates: alternates(lang, "/packages") };
}

export default async function Packages({ params }: PageProps<"/[lang]/packages">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const packages = await activePackages();
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <p className="eyebrow">{d.nav.packages}</p>
      <h1 className="display mt-2 text-5xl">{d.packages.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{d.packages.lead}</p>
      <ul className="mt-10 grid gap-6 md:grid-cols-3">
        {packages.map((p) => <li key={p.id}><PackageCard p={p} lang={lang} d={d} full level={2} /></li>)}
      </ul>
    </div>
  );
}
