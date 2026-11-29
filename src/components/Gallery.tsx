"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Frame } from "./Frame";

export type GalleryPhoto = { id: string; caption: string; shape: "portrait" | "landscape" | "square"; tone: number };
type Labels = { open: string; close: string; prev: string; next: string; dialog: string; counter: string };

/** Masonry grid with an accessible viewer: native <dialog> (focus trap, Esc), arrow keys, and a counter. */
export function Gallery({ photos, palette, labels }: { photos: GalleryPhoto[]; palette: string; labels: Labels }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const open = (i: number, el: HTMLElement) => {
    opener.current = el;
    setIndex(i);
  };
  const close = useCallback(() => dialog.current?.close(), []);
  const move = useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    const el = dialog.current;
    if (index !== null && el && !el.open) el.showModal();
  }, [index]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, move]);

  const current = index === null ? null : photos[index];
  return (
    <>
      <ul className="masonry" data-testid="gallery">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="lift block w-full text-left" aria-label={labels.open.replace("{caption}", p.caption)} onClick={(e) => open(i, e.currentTarget)} data-testid="photo">
              <Frame palette={palette} tone={p.tone} shape={p.shape} label={p.caption} />
              <span className="mt-1 block text-sm text-muted">{p.caption}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={labels.dialog}
        onClose={() => {
          setIndex(null);
          opener.current?.focus();
        }}
        onClick={(e) => e.target === dialog.current && close()}
        data-testid="viewer"
      >
        {current && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4">
            <div className="w-full max-w-3xl">
              <Frame palette={palette} tone={current.tone} shape={current.shape === "portrait" ? "portrait" : "landscape"} label={current.caption} className="mx-auto max-h-[70vh]" />
            </div>
            <p className="display text-center text-xl text-white" data-testid="viewer-caption">{current.caption}</p>
            <p className="text-sm text-[#d9cfc0]" aria-live="polite">{labels.counter.replace("{n}", String((index ?? 0) + 1)).replace("{total}", String(photos.length))}</p>
            <div className="flex gap-3">
              <button type="button" className="btn btn-ghost !border-white !text-white" onClick={() => move(-1)}>{labels.prev}</button>
              <button type="button" className="btn btn-ghost !border-white !text-white" onClick={() => move(1)}>{labels.next}</button>
              <button type="button" className="btn" onClick={close} autoFocus>{labels.close}</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
