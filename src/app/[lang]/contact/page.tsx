import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { InquiryForm } from "./InquiryForm";
import { addDays, addMonths, dayState, dayString, monthGrid, parseDay, todayIn } from "@/lib/rules";
import { activePackages, unavailableDays } from "@/lib/studio";
import { alternates, formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.contactTitle, description: d.meta.contactDesc, alternates: alternates(lang, "/contact") };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Availability calendar (server-rendered, one month at a time) next to the inquiry form. */
export default async function Contact({ params, searchParams }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.contact;
  const today = todayIn(new Date());
  const base = { year: today.getUTCFullYear(), month0: today.getUTCMonth() };
  const m = /^(\d{4})-(\d{2})$/.exec(one(sp.m));
  const offset = m ? Math.min(Math.max((+m[1] - base.year) * 12 + (+m[2] - 1 - base.month0), 0), 36) : today.getUTCDate() >= 24 ? 1 : 0; // near month end, open next month
  const cur = addMonths(base.year, base.month0, offset);
  const grid = monthGrid(cur.year, cur.month0);
  const first = new Date(Date.UTC(cur.year, cur.month0, 1));
  const last = new Date(Date.UTC(cur.year, cur.month0 + 1, 0));
  const [{ blocked, booked }, packages] = await Promise.all([unavailableDays(first, last), activePackages()]);
  const pick1 = parseDay(one(sp.d));
  const selected = pick1 && dayState(pick1, today, blocked, booked) === "FREE" ? dayString(pick1) : "";
  const key = (o: number) => { const x = addMonths(base.year, base.month0, o); return `${x.year}-${String(x.month0 + 1).padStart(2, "0")}`; };
  const link = (o: number, day = "") => `/${lang}/contact?m=${key(o)}${day ? `&d=${day}` : ""}${one(sp.package) ? `&package=${one(sp.package)}` : ""}#${day ? "form" : "calendar"}`;
  const monthName = new Intl.DateTimeFormat(`${lang}-BE`, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(`${lang}-BE`, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))));
  const longDay = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "full", timeZone: "UTC" }).format(x);
  const pkId = packages.some((p) => p.id === one(sp.package)) ? one(sp.package) : "";
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <p className="eyebrow">{d.nav.contact}</p>
      <h1 className="display mt-2 text-5xl">{t.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{t.lead}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
        <section id="calendar" aria-labelledby="cal-h" className="card self-start">
          <h2 id="cal-h" className="display text-2xl">{t.calendar}</h2>
          <div className="mt-3 flex items-center justify-between gap-2">
            {offset > 0 ? <Link className="btn btn-ghost !min-h-[40px] !px-3" href={link(offset - 1)} aria-label={t.prevMonth}>←</Link> : <span className="w-12" />}
            <p className="display text-xl capitalize" aria-live="polite" data-testid="month">{monthName}</p>
            {offset < 36 ? <Link className="btn btn-ghost !min-h-[40px] !px-3" href={link(offset + 1)} aria-label={t.nextMonth} data-testid="next-month">→</Link> : <span className="w-12" />}
          </div>
          <div className="cal mt-3 text-center text-xs font-bold uppercase tracking-wider text-muted" aria-hidden>{weekdays.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="cal mt-1" role="grid" aria-label={monthName}>
            {grid.flat().map((c, i) => {
              if (!c) return <span key={`e${i}`} />;
              const state = dayState(c, today, blocked, booked);
              const k = dayString(c);
              const n = c.getUTCDate();
              if (state === "FREE")
                return <Link key={k} href={link(offset, k)} role="gridcell" className={`cal-day cal-free ${selected === k ? "cal-selected" : ""}`} aria-label={t.pick.replace("{day}", longDay(c))} aria-current={selected === k ? "date" : undefined} data-day={k} data-state="free">{n}</Link>;
              if (state === "BOOKED" || state === "BLOCKED")
                return <span key={k} role="gridcell" className="cal-day cal-taken" aria-label={t.takenDay.replace("{day}", longDay(c))} data-day={k} data-state="taken">{n}</span>;
              return <span key={k} role="gridcell" className="cal-day cal-past" aria-hidden data-state="past">{n}</span>;
            })}
          </div>
          <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted"><span><span className="cal-day cal-free mr-1 inline-flex !min-h-0 px-2">1</span>{t.legendFree}</span><span><span className="cal-day cal-taken mr-1 inline-flex !min-h-0 px-2">1</span>{t.legendTaken}</span></p>
        </section>

        <section aria-labelledby="form-h">
          <h2 id="form-h" className="sr-only">{t.title}</h2>
          <InquiryForm
            lang={lang}
            d={{ ...t, errors: d.errors } as never}
            packages={packages.map((p) => ({ id: p.id, label: `${pick(p, "name", lang)} · ${formatPrice(p.priceCents, lang)}` }))}
            defaults={{ day: selected, packageId: pkId }}
            minDay={dayString(addDays(today, 1))}
          />
        </section>
      </div>
    </div>
  );
}
