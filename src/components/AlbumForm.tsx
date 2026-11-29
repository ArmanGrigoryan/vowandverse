import type { Dictionary } from "@/app/[lang]/dictionaries";

type Album = { titleEn: string; titleNl: string; titleFr: string; storyEn: string; storyNl: string; storyFr: string; location: string; year: number; category: string; palette: string; featured: boolean; published: boolean; position: number };
const PALETTES = ["blush", "sage", "dusk", "gold", "ocean"];

/** Shared by "new album" and "edit album": one text field per language. */
export function AlbumForm({ d, action, album, submit, idp }: { d: Dictionary; action: (fd: FormData) => void | Promise<void>; album?: Album; submit: string; idp: string }) {
  const t = d.admin.albums;
  const L = ["En", "Nl", "Fr"] as const;
  return (
    <form action={action} className="grid gap-4 md:grid-cols-3">
      {L.map((l) => (
        <div key={`t${l}`}><label className="label" htmlFor={`${idp}-title${l}`}>{t.titleF} ({l.toUpperCase()})</label><input id={`${idp}-title${l}`} name={`title${l}`} className="field" required minLength={2} maxLength={80} defaultValue={album?.[`title${l}` as "titleEn"]} /></div>
      ))}
      {L.map((l) => (
        <div key={`s${l}`}><label className="label" htmlFor={`${idp}-story${l}`}>{t.story} ({l.toUpperCase()})</label><textarea id={`${idp}-story${l}`} name={`story${l}`} className="field" required minLength={10} maxLength={600} defaultValue={album?.[`story${l}` as "storyEn"]} /></div>
      ))}
      <div><label className="label" htmlFor={`${idp}-location`}>{t.location}</label><input id={`${idp}-location`} name="location" className="field" required minLength={2} maxLength={80} defaultValue={album?.location} /></div>
      <div><label className="label" htmlFor={`${idp}-year`}>{t.year}</label><input id={`${idp}-year`} name="year" type="number" min={1990} max={2100} step={1} className="field" required defaultValue={album?.year ?? new Date().getFullYear()} /></div>
      <div><label className="label" htmlFor={`${idp}-position`}>{t.position}</label><input id={`${idp}-position`} name="position" type="number" min={0} max={999} step={1} className="field" defaultValue={album?.position ?? 0} /></div>
      <div><label className="label" htmlFor={`${idp}-category`}>{t.category}</label>
        <select id={`${idp}-category`} name="category" className="field" defaultValue={album?.category ?? "WEDDING"}>{(["WEDDING", "ELOPEMENT", "ENGAGEMENT"] as const).map((c) => <option key={c} value={c}>{d.portfolio[c]}</option>)}</select></div>
      <div><label className="label" htmlFor={`${idp}-palette`}>{t.palette}</label>
        <select id={`${idp}-palette`} name="palette" className="field" defaultValue={album?.palette ?? "blush"}>{PALETTES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
      <div className="flex flex-col justify-end gap-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={album?.featured ?? false} /> {t.featured}</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked={album?.published ?? true} /> {t.published}</label>
      </div>
      <div className="md:col-span-3"><button className="btn" data-testid={`${idp}-submit`}>{submit}</button></div>
    </form>
  );
}
