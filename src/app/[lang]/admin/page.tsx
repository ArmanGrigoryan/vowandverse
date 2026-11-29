import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { AutoRefresh } from "@/components/AutoRefresh";
import { STATUSES } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { stats } from "@/lib/studio";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;
  const s = await stats();
  const day = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "long", timeZone: "UTC" }).format(x);
  const cards: [string, string, string][] = [
    [t.total, String(s.total), "stat-total"],
    [d.status.NEW, String(s.counts.NEW ?? 0), "stat-new"],
    [d.status.BOOKED, String(s.counts.BOOKED ?? 0), "stat-booked"],
    [t.conversion, `${s.conversion}%`, "stat-conversion"],
    [t.last30, String(s.last30), "stat-last30"],
    [t.blocked, String(s.blocked), "stat-blocked"],
  ];
  return (
    <div>
      <AutoRefresh seconds={15} />
      <h1 className="display text-4xl">{t.title}</h1>
      {sp.forbidden && <p className="err mt-3" role="alert">{d.admin.forbidden}</p>}
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value, id]) => (
          <div key={id} className="card"><dt className="text-sm text-muted">{label}</dt><dd className="display mt-1 text-4xl" data-testid={id}>{value}</dd></div>
        ))}
      </dl>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="by-status">
          <h2 id="by-status" className="display text-2xl">{t.byStatus}</h2>
          <ul className="mt-3 grid gap-2">
            {STATUSES.map((st) => {
              const n = s.counts[st] ?? 0;
              return (
                <li key={st} className="card flex items-center gap-3 !py-2">
                  <Link className="w-36 underline underline-offset-4" href={`/${lang}/admin/inquiries?status=${st}`}>{d.status[st]}</Link>
                  <div className="h-3 flex-1 rounded bg-sand" role="img" aria-label={`${d.status[st]}: ${n}`}><div className="h-3 rounded bg-brass" style={{ width: `${s.total ? Math.round((n / s.total) * 100) : 0}%` }} /></div>
                  <span className="w-8 text-right font-semibold">{n}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-labelledby="upcoming">
          <h2 id="upcoming" className="display text-2xl">{t.upcoming}</h2>
          {s.upcoming.length === 0 ? <p className="mt-3 text-muted">{t.noUpcoming}</p> : (
            <ul className="mt-3 grid gap-2" data-testid="upcoming">
              {s.upcoming.map((u) => (
                <li key={u.id} className="card !py-2"><Link className="font-semibold underline underline-offset-4" href={`/${lang}/admin/inquiries/${u.id}`}>{u.name}</Link><br /><span className="text-sm text-muted">{day(u.eventDate)} · {u.venue}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
