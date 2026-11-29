import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { requireUser } from "@/lib/session";
import { signOut } from "@/auth";

// Private studio area: never indexed.
export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: LayoutProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang);
  const d = await getDictionary(lang);
  const n = d.admin.nav;
  const items = [
    ["", n.dashboard],
    ["/inquiries", n.inquiries],
    ["/calendar", n.calendar],
    ...(user.role === "OWNER" ? [["/albums", n.albums], ["/packages", n.packages], ["/content", n.content], ["/activity", n.activity]] : []),
  ];
  async function out() {
    "use server";
    await signOut({ redirectTo: `/${lang}/login` });
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:grid md:grid-cols-[210px_1fr] md:gap-8">
      <aside aria-label="Studio" className="mb-6 md:mb-0 no-print">
        <p className="mb-3 text-sm text-muted">{user.name} · {user.role}</p>
        <nav aria-label="Admin" className="flex flex-wrap gap-2 md:flex-col">
          {items.map(([href, label]) => (
            <Link key={href} href={`/${lang}/admin${href}`} className="rounded border border-line bg-surface px-3 py-2 hover:border-brass">{label}</Link>
          ))}
          <form action={out}><button className="w-full rounded border border-line px-3 py-2 text-left hover:border-brass">{n.signOut}</button></form>
        </nav>
      </aside>
      <section className="min-w-0">{children}</section>
    </div>
  );
}
