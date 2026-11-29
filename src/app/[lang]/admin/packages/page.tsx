import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createPackageAction, updatePackageAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";
import type { Dictionary } from "../../dictionaries";

export const dynamic = "force-dynamic";

type Pk = { nameEn: string; nameNl: string; nameFr: string; blurbEn: string; blurbNl: string; blurbFr: string; priceCents: number; hours: number; includesEn: string[]; includesNl: string[]; includesFr: string[]; featured: boolean; active: boolean; position: number };

function PackageForm({ d, action, p, idp, submit }: { d: Dictionary; action: (fd: FormData) => void | Promise<void>; p?: Pk; idp: string; submit: string }) {
  const t = d.admin.pk;
  const L = ["En", "Nl", "Fr"] as const;
  return (
    <form action={action} className="grid gap-3 md:grid-cols-3">
      {L.map((l) => <div key={`n${l}`}><label className="label" htmlFor={`${idp}-name${l}`}>{t.name} ({l.toUpperCase()})</label><input id={`${idp}-name${l}`} name={`name${l}`} className="field" required minLength={2} maxLength={60} defaultValue={p?.[`name${l}` as "nameEn"]} /></div>)}
      {L.map((l) => <div key={`b${l}`}><label className="label" htmlFor={`${idp}-blurb${l}`}>{t.blurb} ({l.toUpperCase()})</label><input id={`${idp}-blurb${l}`} name={`blurb${l}`} className="field" required minLength={5} maxLength={200} defaultValue={p?.[`blurb${l}` as "blurbEn"]} /></div>)}
      {L.map((l) => <div key={`i${l}`}><label className="label" htmlFor={`${idp}-inc${l}`}>{t.includes} ({l.toUpperCase()})</label><textarea id={`${idp}-inc${l}`} name={`includes${l}`} className="field" rows={4} required defaultValue={p?.[`includes${l}` as "includesEn"].join("\n")} /></div>)}
      <div><label className="label" htmlFor={`${idp}-price`}>{t.price}</label><input id={`${idp}-price`} name="priceEur" type="number" min={0} max={100000} step="0.01" className="field" required defaultValue={p ? (p.priceCents / 100).toFixed(2) : "1500.00"} /></div>
      <div><label className="label" htmlFor={`${idp}-hours`}>{t.hours}</label><input id={`${idp}-hours`} name="hours" type="number" min={1} max={24} step={1} className="field" required defaultValue={p?.hours ?? 6} /></div>
      <div><label className="label" htmlFor={`${idp}-pos`}>{t.position}</label><input id={`${idp}-pos`} name="position" type="number" min={0} max={99} step={1} className="field" defaultValue={p?.position ?? 0} /></div>
      <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p?.featured ?? false} /> {t.featured}</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> {t.active}</label>
      <div><button className="btn" data-testid={`${idp}-submit`}>{submit}</button></div>
    </form>
  );
}

export default async function PackagesAdmin({ params, searchParams }: PageProps<"/[lang]/admin/packages">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const rows = await db.package.findMany({ orderBy: { position: "asc" } });
  return (
    <div>
      <h1 className="display text-4xl">{d.admin.pk.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <ul className="mt-4 grid gap-4" data-testid="packages">
        {rows.map((p) => (
          <li key={p.id} className="card" data-testid="package-row">
            <h2 className="display mb-3 text-2xl">{pick(p, "name", lang)}</h2>
            <PackageForm d={d} action={updatePackageAction.bind(null, lang, p.id)} p={p} idp={`p${p.id.slice(-5)}`} submit={d.admin.save} />
          </li>
        ))}
      </ul>
      <section className="card mt-8" aria-labelledby="new-pk">
        <h2 id="new-pk" className="display mb-3 text-2xl">{d.admin.pk.new}</h2>
        <PackageForm d={d} action={createPackageAction.bind(null, lang)} idp="newpk" submit={d.admin.create} />
      </section>
    </div>
  );
}
