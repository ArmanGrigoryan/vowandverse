import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { noteAction, statusAction } from "../../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { nextStatuses, type InquiryStatus } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function InquiryPage({ params, searchParams }: PageProps<"/[lang]/admin/inquiries/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.inq;
  const q = await db.inquiry.findUnique({ where: { id }, include: { package: true, notes: { orderBy: { createdAt: "desc" } } } });
  if (!q) notFound();
  const day = new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "full", timeZone: "UTC" }).format(q.eventDate);
  const when = (x: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Brussels" }).format(x);
  const moves = nextStatuses(q.status as InquiryStatus);
  return (
    <div>
      <p className="mb-2"><Link className="underline underline-offset-4" href={`/${lang}/admin/inquiries`}>← {t.back}</Link></p>
      <h1 className="display text-4xl">#{q.inquiryNo} · {q.name}</h1>
      <p className="mt-1 font-semibold" data-testid="inquiry-status">{d.status[q.status]}</p>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <div className="card mt-4 grid gap-1 text-sm">
        <p>{t.contact}: <a className="underline" href={`mailto:${q.email}`}>{q.email}</a>{q.phone ? ` · ${q.phone}` : ""}</p>
        <p>{t.day}: <strong data-testid="inquiry-day">{day}</strong></p>
        <p>{t.venue}: {q.venue} · {t.guests}: {q.guests}</p>
        <p>{t.package}: {q.package ? pick(q.package, "name", lang) : t.noPackage}</p>
        <p className="mt-2"><strong>{t.message}</strong></p>
        <p className="whitespace-pre-wrap">{q.message}</p>
      </div>
      <h2 className="display mt-6 text-2xl">{t.moveTo}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {moves.map((m) => (
          <form key={m} action={statusAction.bind(null, lang, q.id)}>
            <input type="hidden" name="to" value={m} />
            <button className={`btn ${m === "DECLINED" ? "btn-danger" : m === "BOOKED" ? "" : "btn-ghost"}`} data-testid={`to-${m}`}>{d.status[m]}</button>
          </form>
        ))}
      </div>
      <h2 className="display mt-8 text-2xl">{t.notes}</h2>
      {q.notes.length === 0 ? <p className="text-sm text-muted">{t.noNotes}</p> : (
        <ul className="mt-2 grid gap-1 text-sm" data-testid="notes">{q.notes.map((n) => <li key={n.id}><time dateTime={n.createdAt.toISOString()}>{when(n.createdAt)}</time> · {n.author} · {n.text}</li>)}</ul>
      )}
      <form action={noteAction.bind(null, lang, q.id)} className="mt-3 flex flex-wrap items-end gap-2" aria-label={t.addNote}>
        <div className="min-w-64 flex-1"><label className="label" htmlFor="text">{t.note}</label><input id="text" name="text" className="field" required minLength={2} maxLength={500} /></div>
        <button className="btn btn-ghost" data-testid="add-note">{t.addNote}</button>
      </form>
    </div>
  );
}
