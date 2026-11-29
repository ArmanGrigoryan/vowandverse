import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { blockAction, unblockAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { addDays, dayString, todayIn } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CalendarAdmin({ params, searchParams }: PageProps<"/[lang]/admin/calendar">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.cal;
  const today = todayIn(new Date());
  const [blocked, booked] = await Promise.all([
    db.blockedDate.findMany({ where: { day: { gt: today } }, orderBy: { day: "asc" }, take: 60 }),
    db.inquiry.findMany({ where: { status: "BOOKED", eventDate: { gt: today } }, orderBy: { eventDate: "asc" }, take: 60, select: { id: true, name: true, eventDate: true } }),
  ]);
  const fmt = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "full", timeZone: "UTC" }).format(x);
  return (
    <div>
      <h1 className="display text-4xl">{t.title}</h1>
      <p className="mt-1 text-muted">{t.lead}</p>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <form action={blockAction.bind(null, lang)} className="card mt-4 flex flex-wrap items-end gap-3" aria-label={t.blockTitle}>
        <h2 className="display w-full text-2xl">{t.blockTitle}</h2>
        <div><label className="label" htmlFor="day">{t.day}</label><input id="day" name="day" type="date" className="field" required min={dayString(addDays(today, 1))} /></div>
        <div className="min-w-56 flex-1"><label className="label" htmlFor="reason">{t.reason}</label><input id="reason" name="reason" className="field" required minLength={2} maxLength={80} /></div>
        <button className="btn" data-testid="block">{t.block}</button>
      </form>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="bl">
          <h2 id="bl" className="display text-2xl">{t.blockedList}</h2>
          {blocked.length === 0 ? <p className="mt-2 text-muted">{d.admin.empty}</p> : (
            <ul className="mt-2 grid gap-2" data-testid="blocked">
              {blocked.map((b) => (
                <li key={b.id} className="card flex items-center justify-between gap-3 !py-2" data-testid="blocked-row">
                  <span><strong>{fmt(b.day)}</strong><br /><span className="text-sm text-muted">{b.reason}</span></span>
                  <form action={unblockAction.bind(null, lang, b.id)}><button className="btn btn-ghost !min-h-[40px]">{t.unblock}</button></form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="bk">
          <h2 id="bk" className="display text-2xl">{t.booked}</h2>
          {booked.length === 0 ? <p className="mt-2 text-muted">{d.admin.empty}</p> : (
            <ul className="mt-2 grid gap-2" data-testid="booked">
              {booked.map((b) => <li key={b.id} className="card !py-2"><strong>{fmt(b.eventDate)}</strong><br /><span className="text-sm text-muted">{b.name}</span></li>)}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
