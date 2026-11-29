import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createFaqAction, createTestimonialAction, deleteFaqAction, deleteTestimonialAction, toggleTestimonialAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function ContentAdmin({ params, searchParams }: PageProps<"/[lang]/admin/content">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.content;
  const [testimonials, faqs, albums] = await Promise.all([
    db.testimonial.findMany({ orderBy: { position: "asc" } }),
    db.faq.findMany({ orderBy: { position: "asc" } }),
    db.album.findMany({ orderBy: { position: "asc" }, select: { id: true, titleEn: true, titleNl: true, titleFr: true } }),
  ]);
  const L = ["En", "Nl", "Fr"] as const;
  return (
    <div>
      <h1 className="display text-4xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />

      <h2 className="display mt-6 text-2xl">{t.testimonials}</h2>
      <ul className="mt-3 grid gap-2" data-testid="testimonials">
        {testimonials.map((x) => (
          <li key={x.id} className="card flex flex-wrap items-center justify-between gap-3 !py-3" data-testid="testimonial-row">
            <span><strong>{x.couple}</strong> <span className="text-sm text-muted">· {pick(x, "quote", lang).slice(0, 70)}{x.published ? "" : " · —"}</span></span>
            <span className="flex gap-2">
              <form action={toggleTestimonialAction.bind(null, lang, x.id, !x.published)}><button className="btn btn-ghost !min-h-[40px]">{x.published ? t.hide : t.show}</button></form>
              <form action={deleteTestimonialAction.bind(null, lang, x.id)}><button className="btn btn-danger !min-h-[40px]">{d.admin.delete}</button></form>
            </span>
          </li>
        ))}
      </ul>
      <form action={createTestimonialAction.bind(null, lang)} className="card mt-4 grid gap-3 md:grid-cols-3" aria-label={t.newTestimonial}>
        <h3 className="display text-xl md:col-span-3">{t.newTestimonial}</h3>
        <div><label className="label" htmlFor="couple">{t.couple}</label><input id="couple" name="couple" className="field" required minLength={2} maxLength={60} /></div>
        <div className="md:col-span-2"><label className="label" htmlFor="albumId">{d.admin.nav.albums}</label>
          <select id="albumId" name="albumId" className="field"><option value="">—</option>{albums.map((a) => <option key={a.id} value={a.id}>{pick(a, "title", lang)}</option>)}</select></div>
        {L.map((l) => <div key={l}><label className="label" htmlFor={`q${l}`}>{t.quote} ({l.toUpperCase()})</label><textarea id={`q${l}`} name={`quote${l}`} className="field" required minLength={10} maxLength={400} /></div>)}
        <div><button className="btn" data-testid="add-testimonial">{d.admin.create}</button></div>
      </form>

      <h2 className="display mt-10 text-2xl">{t.faq}</h2>
      <ul className="mt-3 grid gap-2" data-testid="faqs">
        {faqs.map((f) => (
          <li key={f.id} className="card flex flex-wrap items-center justify-between gap-3 !py-3" data-testid="faq-row">
            <span>{pick(f, "q", lang)}</span>
            <form action={deleteFaqAction.bind(null, lang, f.id)}><button className="btn btn-danger !min-h-[40px]">{d.admin.delete}</button></form>
          </li>
        ))}
      </ul>
      <form action={createFaqAction.bind(null, lang)} className="card mt-4 grid gap-3 md:grid-cols-3" aria-label={t.newFaq}>
        <h3 className="display text-xl md:col-span-3">{t.newFaq}</h3>
        {L.map((l) => <div key={`q${l}`}><label className="label" htmlFor={`fq${l}`}>{t.question} ({l.toUpperCase()})</label><input id={`fq${l}`} name={`q${l}`} className="field" required minLength={5} maxLength={160} /></div>)}
        {L.map((l) => <div key={`a${l}`}><label className="label" htmlFor={`fa${l}`}>{t.answer} ({l.toUpperCase()})</label><textarea id={`fa${l}`} name={`a${l}`} className="field" required minLength={5} maxLength={600} /></div>)}
        <div><button className="btn" data-testid="add-faq">{d.admin.create}</button></div>
      </form>
    </div>
  );
}
