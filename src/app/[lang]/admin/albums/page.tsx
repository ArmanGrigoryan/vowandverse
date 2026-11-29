import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createAlbumAction } from "../actions";
import { AlbumForm } from "@/components/AlbumForm";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function AlbumsAdmin({ params, searchParams }: PageProps<"/[lang]/admin/albums">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.albums;
  const albums = await db.album.findMany({ include: { _count: { select: { photos: true } } }, orderBy: [{ position: "asc" }, { year: "desc" }] });
  return (
    <div>
      <h1 className="display text-4xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <ul className="mt-4 grid gap-2" data-testid="albums">
        {albums.map((a) => (
          <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 !py-3" data-testid="album-row" data-slug={a.slug}>
            <span><strong>{pick(a, "title", lang)}</strong> <span className="text-sm text-muted">· {d.portfolio[a.category]} · {a.year} · {t.photos}: {a._count.photos}{a.published ? "" : " · —"}</span></span>
            <Link className="underline underline-offset-4" href={`/${lang}/admin/albums/${a.id}`}>{d.admin.edit}</Link>
          </li>
        ))}
      </ul>
      <section className="card mt-8" aria-labelledby="new-album">
        <h2 id="new-album" className="display mb-3 text-2xl">{t.new}</h2>
        <AlbumForm d={d} action={createAlbumAction.bind(null, lang)} submit={d.admin.create} idp="new" />
      </section>
    </div>
  );
}
