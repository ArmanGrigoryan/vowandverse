"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, type Role } from "@/lib/session";
import { STATUSES, type InquiryStatus } from "@/lib/rules";
import {
  StudioError, addNote, addPhoto, blockDay, createAlbum, createFaq, createPackage, createTestimonial, deleteAlbum, deleteFaq, deleteTestimonial, removePhoto, setStatus,
  unblockDay, updateAlbum, updatePackage, updateTestimonial,
} from "@/lib/studio";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const on = (fd: FormData, k: string) => fd.get(k) === "on";

/** Runs a service call; a StudioError becomes a code in the URL so the page shows a translated message. */
async function run(lang: string, path: string, roles: Role[] | undefined, fn: (actor: string) => Promise<unknown>, after?: string) {
  const user = await requireUser(lang, roles);
  const sep = path.includes("?") ? "&" : "?";
  try {
    await fn(user.email);
  } catch (e) {
    if (e instanceof StudioError) redirect(`/${lang}/admin${path}${sep}err=${e.code}`);
    throw e;
  }
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin${after ?? path}${after ? "" : sep}${after ? "?ok=1" : "ok=1"}`);
}

// ---- Inquiries and calendar (OWNER and STAFF) ----

export async function statusAction(lang: string, id: string, fd: FormData) {
  const to = str(fd, "to") as InquiryStatus;
  await run(lang, `/inquiries/${id}`, undefined, (a) => (STATUSES.includes(to) ? setStatus(id, to, a) : Promise.reject(new StudioError("INVALID"))));
}
export async function noteAction(lang: string, id: string, fd: FormData) {
  await run(lang, `/inquiries/${id}`, undefined, (a) => addNote(id, str(fd, "text"), a));
}
export async function blockAction(lang: string, fd: FormData) {
  await run(lang, "/calendar", undefined, (a) => blockDay(str(fd, "day"), str(fd, "reason"), a));
}
export async function unblockAction(lang: string, id: string) {
  await run(lang, "/calendar", undefined, (a) => unblockDay(id, a));
}

// ---- Content (OWNER only) ----

const albumFields = (fd: FormData) => ({
  titleEn: str(fd, "titleEn"), titleNl: str(fd, "titleNl"), titleFr: str(fd, "titleFr"), storyEn: str(fd, "storyEn"), storyNl: str(fd, "storyNl"), storyFr: str(fd, "storyFr"),
  location: str(fd, "location"), year: str(fd, "year"), category: str(fd, "category"), palette: str(fd, "palette"), featured: on(fd, "featured"), published: on(fd, "published"), position: str(fd, "position") || "0",
});
export async function createAlbumAction(lang: string, fd: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  let id = "";
  try {
    id = (await createAlbum(albumFields(fd), user.email)).id;
  } catch (e) {
    if (e instanceof StudioError) redirect(`/${lang}/admin/albums?err=${e.code}`);
    throw e;
  }
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin/albums/${id}?ok=1`);
}
export async function updateAlbumAction(lang: string, id: string, fd: FormData) {
  await run(lang, `/albums/${id}`, ["OWNER"], (a) => updateAlbum(id, albumFields(fd), a));
}
export async function deleteAlbumAction(lang: string, id: string) {
  await run(lang, `/albums/${id}`, ["OWNER"], (a) => deleteAlbum(id, a), "/albums");
}
export async function addPhotoAction(lang: string, id: string, fd: FormData) {
  await run(lang, `/albums/${id}`, ["OWNER"], (a) => addPhoto(id, { captionEn: str(fd, "captionEn"), captionNl: str(fd, "captionNl"), captionFr: str(fd, "captionFr"), shape: str(fd, "shape"), tone: str(fd, "tone") }, a));
}
export async function removePhotoAction(lang: string, albumId: string, photoId: string) {
  await run(lang, `/albums/${albumId}`, ["OWNER"], (a) => removePhoto(photoId, a));
}

const packageFields = (fd: FormData) => ({
  nameEn: str(fd, "nameEn"), nameNl: str(fd, "nameNl"), nameFr: str(fd, "nameFr"), blurbEn: str(fd, "blurbEn"), blurbNl: str(fd, "blurbNl"), blurbFr: str(fd, "blurbFr"),
  priceEur: str(fd, "priceEur"), hours: str(fd, "hours"), includesEn: String(fd.get("includesEn") ?? ""), includesNl: String(fd.get("includesNl") ?? ""), includesFr: String(fd.get("includesFr") ?? ""),
  featured: on(fd, "featured"), active: on(fd, "active"), position: str(fd, "position") || "0",
});
export async function createPackageAction(lang: string, fd: FormData) {
  await run(lang, "/packages", ["OWNER"], (a) => createPackage(packageFields(fd), a));
}
export async function updatePackageAction(lang: string, id: string, fd: FormData) {
  await run(lang, "/packages", ["OWNER"], (a) => updatePackage(id, packageFields(fd), a));
}

export async function createTestimonialAction(lang: string, fd: FormData) {
  await run(lang, "/content", ["OWNER"], (a) => createTestimonial({ couple: str(fd, "couple"), quoteEn: str(fd, "quoteEn"), quoteNl: str(fd, "quoteNl"), quoteFr: str(fd, "quoteFr"), albumId: str(fd, "albumId") || undefined }, a));
}
export async function toggleTestimonialAction(lang: string, id: string, published: boolean) {
  await run(lang, "/content", ["OWNER"], (a) => updateTestimonial(id, published, a));
}
export async function deleteTestimonialAction(lang: string, id: string) {
  await run(lang, "/content", ["OWNER"], (a) => deleteTestimonial(id, a));
}
export async function createFaqAction(lang: string, fd: FormData) {
  await run(lang, "/content", ["OWNER"], (a) => createFaq({ qEn: str(fd, "qEn"), qNl: str(fd, "qNl"), qFr: str(fd, "qFr"), aEn: str(fd, "aEn"), aNl: str(fd, "aNl"), aFr: str(fd, "aFr") }, a));
}
export async function deleteFaqAction(lang: string, id: string) {
  await run(lang, "/content", ["OWNER"], (a) => deleteFaq(id, a));
}
