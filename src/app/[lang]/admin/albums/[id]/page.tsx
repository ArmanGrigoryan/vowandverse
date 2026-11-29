import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { addPhotoAction, deleteAlbumAction, removePhotoAction, updateAlbumAction } from "../../actions";
import { AlbumForm } from "@/components/AlbumForm";
import { Flash } from "@/components/Flash";
import { Frame } from "@/components/Frame";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function AlbumEdit({ params, searchParams }: PageProps<"/[lang]/admin/albums/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.albums;
  const a = await db.album.findUnique({ where: { id }, include: { photos: { orderBy: { position: "asc" } } } });
  if (!a) notFound();
  return (
    <div>
      <p className="mb-2"><Link className="underline underline-offset-4" href={`/${lang}/admin/albums`}>← {t.title}</Link></p>
      <h1 className="display text-4xl">{pick(a, "title", lang)}</h1>
      <p className="mt-1 text-sm"><Link className="underline underline-offset-4" href={`/${lang}/portfolio/${a.slug}`}>{t.view}</Link></p>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <section className="card mt-4"><AlbumForm d={d} action={updateAlbumAction.bind(null, lang, a.id)} album={a} submit={d.admin.save} idp="edit" /></section>

      <h2 className="display mt-8 text-2xl">{t.photos} ({a.photos.length})</h2>
      <p className="text-sm text-muted">{t.sampleNote}</p>
      <ul className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4" data-testid="admin-photos">
        {a.photos.map((p) => (
          <li key={p.id}>
            <Frame palette={a.palette} tone={p.tone} shape={p.shape as "portrait"} label={pick(p, "caption", lang)} />
            <p className="mt-1 text-sm">{pick(p, "caption", lang)}</p>
            <form action={removePhotoAction.bind(null, lang, a.id, p.id)}><button className="text-sm underline">{t.remove}</button></form>
          </li>
        ))}
      </ul>
      <form action={addPhotoAction.bind(null, lang, a.id)} className="card mt-4 grid gap-3 md:grid-cols-3" aria-label={t.addPhoto}>
        <h3 className="display text-xl md:col-span-3">{t.addPhoto}</h3>
        {(["En", "Nl", "Fr"] as const).map((l) => (
          <div key={l}><label className="label" htmlFor={`cap${l}`}>{t.caption} ({l.toUpperCase()})</label><input id={`cap${l}`} name={`caption${l}`} className="field" required minLength={2} maxLength={100} /></div>
        ))}
        <div><label className="label" htmlFor="shape">{t.shape}</label>
          <select id="shape" name="shape" className="field"><option value="landscape">{t.landscape}</option><option value="portrait">{t.portrait}</option><option value="square">{t.square}</option></select></div>
        <div><label className="label" htmlFor="tone">{t.tone}</label>
          <select id="tone" name="tone" className="field">{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n + 1}</option>)}</select></div>
        <div className="flex items-end"><button className="btn" data-testid="add-photo">{d.admin.create}</button></div>
      </form>

      <form action={deleteAlbumAction.bind(null, lang, a.id)} className="mt-8"><button className="btn btn-danger" data-testid="delete-album">{d.admin.delete}</button></form>
    </div>
  );
}
