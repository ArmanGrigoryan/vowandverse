import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { AutoRefresh } from "@/components/AutoRefresh";
import { STATUSES } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { listInquiries } from "@/lib/studio";

export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Inquiries({ params, searchParams }: PageProps<"/[lang]/admin/inquiries">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.inq;
  const status = STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q).slice(0, 80);
  const { rows, total, page, pages } = await listInquiries({ status, q, page: Number(one(sp.page)) || 1 });
  const href = (p: number) => `/${lang}/admin/inquiries?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), page: String(p) })}`;
  const day = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "medium", timeZone: "UTC" }).format(x);
  return (
    <div>
      <AutoRefresh seconds={20} />
      <h1 className="display text-4xl">{t.title}</h1>
      <form method="get" className="mt-4 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1"><label className="label" htmlFor="q">{t.search}</label><input id="q" name="q" defaultValue={q} className="field" maxLength={80} /></div>
        <div><label className="label" htmlFor="status">{t.status}</label>
          <select id="status" name="status" defaultValue={status ?? ""} className="field"><option value="">{t.all}</option>{STATUSES.map((s) => <option key={s} value={s}>{d.status[s]}</option>)}</select></div>
        <button className="btn btn-ghost" data-testid="filter">{t.filter}</button>
      </form>
      <p className="mt-3 text-sm text-muted" data-testid="result-count">{t.results.replace("{n}", String(total))}</p>
      {rows.length === 0 ? <p className="mt-6 text-muted">{d.admin.empty}</p> : (
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="inquiries">
            <caption className="sr-only">{t.title}</caption>
            <thead><tr className="border-b border-line"><th className="py-2">{t.no}</th><th>{t.names}</th><th>{t.day}</th><th>{t.venue}</th><th>{t.guests}</th><th>{t.status}</th><th> </th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line" data-testid="inquiry-row" data-no={r.inquiryNo}>
                  <td className="py-2 font-mono font-semibold">#{r.inquiryNo}</td><td>{r.name}</td><td>{day(r.eventDate)}</td><td>{r.venue}</td><td>{r.guests}</td>
                  <td><span className="rounded bg-sand px-2 py-0.5 font-semibold" data-status={r.status}>{d.status[r.status]}</span></td>
                  <td><Link className="underline underline-offset-4" href={`/${lang}/admin/inquiries/${r.id}`}>{d.admin.open}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-4">
          {page > 1 ? <Link className="btn btn-ghost" href={href(page - 1)}>{d.portfolio.prev}</Link> : <span />}
          <span className="text-sm text-muted">{d.portfolio.page.replace("{p}", String(page)).replace("{n}", String(pages))}</span>
          {page < pages ? <Link className="btn btn-ghost" href={href(page + 1)}>{d.portfolio.next}</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
