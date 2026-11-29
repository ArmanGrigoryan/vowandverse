import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  StudioError, addNote, addPhoto, blockDay, checkDate, createAlbum, createFaq, createInquiry, createPackage, createTestimonial, deleteAlbum, deleteFaq, deleteTestimonial, getAlbum,
  listAlbums, listInquiries, removePhoto, setStatus, stats, unblockDay, updateAlbum, updatePackage, updateTestimonial,
} from "@/lib/studio";

// Everything happens in 2040-2041 with "now" fixed in 2039, so the tests never touch demo dates.
const NOW = new Date("2039-12-01T10:00:00Z");
const tag = `t${Date.now() % 100000}`;
const mail = (n: string) => `${n}-${tag}@studio-test.example`;
const albumIds: string[] = [];
const packageIds: string[] = [];
const testimonialIds: string[] = [];
const faqIds: string[] = [];
let n = 0;
const day = (i: number) => new Date(Date.UTC(2040, 0, 1 + i)).toISOString().slice(0, 10);
const inquiry = (over: Record<string, unknown> = {}) =>
  createInquiry({ name: "Test Couple", email: mail(`c${++n}`), eventDate: day(100 + n * 2), venue: "Test Barn", guests: 80, message: "We would love to talk about our day", ...over }, NOW);
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: unknown) => (e instanceof StudioError ? e.code : String(e)));
const albumData = (over: Record<string, unknown> = {}) => ({
  titleEn: `Test album ${tag} ${++n}`, titleNl: "Testalbum", titleFr: "Album test", storyEn: "A short story about the day", storyNl: "Een kort verhaal over de dag", storyFr: "Une courte histoire du jour",
  location: "Ghent", year: 2040, category: "WEDDING", palette: "blush", ...over,
});
const pkgData = (over: Record<string, unknown> = {}) => ({
  nameEn: `Test package ${tag}`, nameNl: "Testpakket", nameFr: "Forfait test", blurbEn: "Everything you need", blurbNl: "Alles wat je nodig hebt", blurbFr: "Tout ce qu'il vous faut",
  priceEur: 1500, hours: 6, includesEn: "Two photographers\nOnline gallery", includesNl: "Twee fotografen\nOnline galerij", includesFr: "Deux photographes\nGalerie en ligne", ...over,
});

beforeAll(async () => {
  const pk = await createPackage(pkgData(), "test");
  packageIds.push(pk.id);
});
afterAll(async () => {
  await db.inquiry.deleteMany({ where: { email: { endsWith: "@studio-test.example" } } });
  await db.blockedDate.deleteMany({ where: { reason: { startsWith: "TEST" } } });
  await db.album.deleteMany({ where: { id: { in: albumIds } } });
  await db.testimonial.deleteMany({ where: { id: { in: testimonialIds } } });
  await db.faq.deleteMany({ where: { id: { in: faqIds } } });
  await db.package.deleteMany({ where: { id: { in: packageIds } } });
  await db.activityLog.deleteMany({ where: { actor: "test" } });
  await db.$disconnect();
});

describe("inquiries", () => {
  it("creates a NEW inquiry with a package and lowercases the email", async () => {
    const q = await inquiry({ email: mail("UPPER").toUpperCase(), packageId: packageIds[0], phone: "+32 470 12 34 56" });
    const r = await db.inquiry.findUniqueOrThrow({ where: { id: q.id } });
    expect(r.status).toBe("NEW");
    expect(r.email).toBe(mail("upper"));
    expect(r.packageId).toBe(packageIds[0]);
  });
  it("validates every field", async () => {
    expect(await code(inquiry({ name: "A" }))).toBe("INVALID");
    expect(await code(inquiry({ email: "nope" }))).toBe("INVALID");
    expect(await code(inquiry({ phone: "call me" }))).toBe("INVALID");
    expect(await code(inquiry({ guests: 0 }))).toBe("INVALID");
    expect(await code(inquiry({ guests: "many" }))).toBe("INVALID");
    expect(await code(inquiry({ message: "short" }))).toBe("INVALID");
    expect(await code(inquiry({ venue: "" }))).toBe("INVALID");
    expect(await code(inquiry({ eventDate: "2040-02-30" }))).toBe("INVALID");
    expect(await code(inquiry({ packageId: "does-not-exist" }))).toBe("NOT_FOUND");
  });
  it("drops spam (filled honeypot), past and too-far dates", async () => {
    expect(await code(inquiry({ website: "http://spam.example" }))).toBe("SPAM");
    expect(await code(inquiry({ eventDate: "2039-11-30" }))).toBe("DATE_PAST");
    expect(await code(inquiry({ eventDate: "2039-12-01" }))).toBe("DATE_PAST"); // today is not bookable
    expect(await code(inquiry({ eventDate: "2043-12-02" }))).toBe("DATE_PAST"); // more than 3 years ahead
  });
  it("limits one email to 5 inquiries per day", async () => {
    const email = mail("flood");
    for (let i = 0; i < 5; i++) await inquiry({ email });
    expect(await code(inquiry({ email }))).toBe("TOO_MANY");
  });
});

describe("pipeline and booking", () => {
  it("follows the allowed moves and logs each one", async () => {
    const q = await inquiry();
    await setStatus(q.id, "CONTACTED", "test");
    await setStatus(q.id, "QUOTED", "test");
    expect(await code(setStatus(q.id, "NEW", "test"))).toBe("BAD_STATE");
    await setStatus(q.id, "BOOKED", "test");
    expect(await code(setStatus(q.id, "CONTACTED", "test"))).toBe("BAD_STATE");
    await setStatus(q.id, "DECLINED", "test");
    await setStatus(q.id, "NEW", "test"); // reopen
    expect(await code(setStatus("nope", "CONTACTED", "test"))).toBe("NOT_FOUND");
    expect(await db.activityLog.count({ where: { entityId: q.id, actor: "test" } })).toBeGreaterThanOrEqual(5);
  });
  it("a booked date disappears for everyone else and comes back when the booking is cancelled", async () => {
    const d = day(900);
    const a = await inquiry({ eventDate: d });
    const b = await inquiry({ eventDate: d }); // both asked before it was booked
    await setStatus(a.id, "BOOKED", "test");
    expect(await checkDate(d, NOW)).toBe("BOOKED");
    expect(await code(inquiry({ eventDate: d }))).toBe("DATE_UNAVAILABLE");
    expect(await code(setStatus(b.id, "BOOKED", "test"))).toBe("DATE_UNAVAILABLE");
    await setStatus(a.id, "DECLINED", "test");
    expect(await checkDate(d, NOW)).toBe("FREE");
    await setStatus(b.id, "BOOKED", "test");
  });
  it("5 simultaneous bookings of one date: exactly one wins (database unique index)", async () => {
    const d = day(910);
    const qs = await Promise.all([1, 2, 3, 4, 5].map(() => inquiry({ eventDate: d })));
    const res = await Promise.all(qs.map((q) => code(setStatus(q.id, "BOOKED", "test"))));
    expect(res.filter((r) => r === "OK")).toHaveLength(1);
    expect(res.filter((r) => r === "DATE_UNAVAILABLE")).toHaveLength(4);
    expect(await db.inquiry.count({ where: { eventDate: new Date(d), status: "BOOKED" } })).toBe(1);
  });
  it("the database refuses two BOOKED inquiries on one day even when the service is bypassed", async () => {
    const d = day(920);
    const [a, b] = await Promise.all([inquiry({ eventDate: d }), inquiry({ eventDate: d })]);
    await db.inquiry.update({ where: { id: a.id }, data: { status: "BOOKED" } });
    await db.inquiry.update({ where: { id: b.id }, data: { status: "BOOKED" } }).then(
      () => expect.unreachable("second booking accepted"),
      (e) => expect(String(e.code ?? e.message)).toMatch(/P2002|unique/i),
    );
  });
  it("notes are validated and stored", async () => {
    const q = await inquiry();
    expect(await code(addNote(q.id, "x", "test"))).toBe("INVALID");
    await addNote(q.id, "Called, wants a quote", "test");
    expect(await db.inquiryNote.count({ where: { inquiryId: q.id } })).toBe(1);
    expect(await code(addNote("nope", "Hello there", "test"))).toBe("NOT_FOUND");
  });
  it("lists with status filter, search and pagination", async () => {
    const tagName = `Zed${tag}`;
    for (let i = 0; i < 12; i++) await inquiry({ name: `${tagName} ${i}`, email: mail(`list${i}`) });
    const all = await listInquiries({ q: tagName });
    expect(all.total).toBe(12);
    expect(all.rows).toHaveLength(10);
    expect(all.pages).toBe(2);
    const p2 = await listInquiries({ q: tagName, page: 2 });
    expect(p2.rows).toHaveLength(2);
    expect((await listInquiries({ q: tagName, status: "BOOKED" })).total).toBe(0);
    expect((await listInquiries({ q: mail("list3").toUpperCase() })).total).toBe(1); // case-insensitive
  });
});

describe("calendar", () => {
  it("blocks days, hides them from inquiries, and refuses booking a blocked day", async () => {
    const d = day(930);
    const q = await inquiry({ eventDate: d });
    await blockDay(d, "TEST holiday", "test", NOW);
    expect(await checkDate(d, NOW)).toBe("BLOCKED");
    expect(await code(inquiry({ eventDate: d }))).toBe("DATE_UNAVAILABLE");
    expect(await code(setStatus(q.id, "BOOKED", "test"))).toBe("BLOCK_CONFLICT");
    expect(await code(blockDay(d, "TEST again", "test", NOW))).toBe("DUPLICATE");
    const b = await db.blockedDate.findFirstOrThrow({ where: { reason: "TEST holiday" } });
    await unblockDay(b.id, "test");
    expect(await checkDate(d, NOW)).toBe("FREE");
  });
  it("cannot block a booked day, a past day or with a bad reason", async () => {
    const d = day(940);
    const q = await inquiry({ eventDate: d });
    await setStatus(q.id, "BOOKED", "test");
    expect(await code(blockDay(d, "TEST conflict", "test", NOW))).toBe("BLOCK_CONFLICT");
    expect(await code(blockDay("2039-11-01", "TEST past", "test", NOW))).toBe("DATE_PAST");
    expect(await code(blockDay(day(950), "x", "test", NOW))).toBe("INVALID");
    expect(await code(blockDay("garbage", "TEST bad", "test", NOW))).toBe("INVALID");
    expect(await code(unblockDay("nope", "test"))).toBe("NOT_FOUND");
  });
});

describe("content management", () => {
  it("creates, updates, hides and deletes an album with photos; slugs are unique", async () => {
    const a = await createAlbum(albumData({ titleEn: `Élise & Tom ${tag}` }), "test");
    albumIds.push(a.id);
    expect(a.slug).toBe(`elise-tom-${tag}`);
    expect(await code(createAlbum(albumData({ titleEn: `Élise & Tom ${tag}` }), "test"))).toBe("DUPLICATE");
    expect(await code(createAlbum(albumData({ year: 1800 }), "test"))).toBe("INVALID");
    expect(await code(createAlbum(albumData({ palette: "neon" }), "test"))).toBe("INVALID");
    await addPhoto(a.id, { captionEn: "First dance", captionNl: "Openingsdans", captionFr: "Première danse", shape: "portrait", tone: 1 }, "test");
    expect(await code(addPhoto(a.id, { captionEn: "x", captionNl: "x", captionFr: "x", shape: "round", tone: 9 }, "test"))).toBe("INVALID");
    const shown = await getAlbum(a.slug);
    expect(shown?.photos).toHaveLength(1);
    await updateAlbum(a.id, albumData({ titleEn: `Élise & Tom ${tag}`, published: false }), "test");
    expect(await getAlbum(a.slug)).toBeNull(); // unpublished albums are not public
    expect((await listAlbums({ includeHidden: true })).rows.some((x) => x.id === a.id)).toBe(true);
    expect((await listAlbums({})).rows.some((x) => x.id === a.id)).toBe(false);
    const photo = await db.photo.findFirstOrThrow({ where: { albumId: a.id } });
    await removePhoto(photo.id, "test");
    await deleteAlbum(a.id, "test");
    expect(await db.photo.count({ where: { albumId: a.id } })).toBe(0);
  });
  it("filters albums by category", async () => {
    const e = await createAlbum(albumData({ category: "ELOPEMENT" }), "test");
    albumIds.push(e.id);
    const r = await listAlbums({ category: "ELOPEMENT" });
    expect(r.rows.every((x) => x.category === "ELOPEMENT")).toBe(true);
    expect(r.rows.some((x) => x.id === e.id)).toBe(true);
  });
  it("packages: prices become cents, includes need 1-10 lines, inactive packages cannot be asked for", async () => {
    const pk = await createPackage(pkgData({ nameEn: `Second ${tag}`, priceEur: 1234.56 }), "test");
    packageIds.push(pk.id);
    expect(pk.priceCents).toBe(123456);
    expect(pk.includesEn).toEqual(["Two photographers", "Online gallery"]);
    expect(await code(createPackage(pkgData({ includesEn: "" }), "test"))).toBe("INVALID");
    expect(await code(createPackage(pkgData({ priceEur: -1 }), "test"))).toBe("INVALID");
    expect(await code(createPackage(pkgData({ hours: 30 }), "test"))).toBe("INVALID");
    await updatePackage(pk.id, pkgData({ nameEn: `Second ${tag}`, active: false }), "test");
    expect(await code(inquiry({ packageId: pk.id }))).toBe("NOT_FOUND");
  });
  it("testimonials and FAQ entries can be created, hidden and deleted", async () => {
    const t = await createTestimonial({ couple: `Test ${tag}`, quoteEn: "The best day of our lives", quoteNl: "De beste dag van ons leven", quoteFr: "Le plus beau jour de notre vie" }, "test");
    testimonialIds.push(t.id);
    await updateTestimonial(t.id, false, "test");
    expect((await db.testimonial.findUniqueOrThrow({ where: { id: t.id } })).published).toBe(false);
    expect(await code(createTestimonial({ couple: "A", quoteEn: "x" }, "test"))).toBe("INVALID");
    await deleteTestimonial(t.id, "test");
    const f = await createFaq({ qEn: "Do you travel?", qNl: "Reis je ook?", qFr: "Voyagez-vous ?", aEn: "Yes, anywhere in Europe", aNl: "Ja, overal in Europa", aFr: "Oui, partout en Europe" }, "test");
    faqIds.push(f.id);
    await deleteFaq(f.id, "test");
    expect(await code(deleteFaq("nope", "test"))).toBe("NOT_FOUND");
  });
});

describe("dashboard", () => {
  it("counts inquiries by status and lists upcoming bookings", async () => {
    const before = await stats(NOW);
    const q = await inquiry();
    await setStatus(q.id, "BOOKED", "test");
    const after = await stats(NOW);
    expect(after.total).toBe(before.total + 1);
    expect(after.counts.BOOKED ?? 0).toBe((before.counts.BOOKED ?? 0) + 1);
    expect(after.conversion).toBeGreaterThanOrEqual(0);
  });
});
