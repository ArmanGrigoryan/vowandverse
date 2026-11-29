import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import type { Lang } from "@/lib/site";

export function Footer({ lang, dict }: { lang: Lang; dict: Dictionary }) {
  return (
    <footer className="mt-20 bg-charcoal text-[#e6dccb] no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-10 text-sm">
        <div>
          <p className="display text-xl text-white">Vow <span className="italic">&amp;</span> Verse</p>
          <p className="mt-1 max-w-xl">{dict.footer.demo}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-5">
          <Link href={`/${lang}/privacy`} className="underline underline-offset-4">{dict.footer.privacy}</Link>
          <Link href={`/${lang}/login`} className="underline underline-offset-4">{dict.nav.admin}</Link>
        </nav>
      </div>
    </footer>
  );
}
