import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import type { Lang } from "@/lib/site";
import { LangSwitcher } from "./LangSwitcher";

export function Header({ lang, dict }: { lang: Lang; dict: Dictionary }) {
  const links = [
    { href: `/${lang}/portfolio`, label: dict.nav.portfolio },
    { href: `/${lang}/packages`, label: dict.nav.packages },
    { href: `/${lang}/faq`, label: dict.nav.faq },
  ];
  return (
    <header className="border-b border-line bg-bg/95 no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-4">
        <Link href={`/${lang}`} className="display text-2xl tracking-tight" aria-label="Vow & Verse">
          Vow <span className="italic text-brass">&amp;</span> Verse
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="py-2 text-[15px] hover:text-brass hover:underline hover:underline-offset-4">{l.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <Link href={`/${lang}/contact`} className="btn !min-h-[40px] !px-4 text-sm">{dict.nav.contact}</Link>
          <LangSwitcher lang={lang} label={dict.nav.language} />
        </div>
      </div>
    </header>
  );
}
