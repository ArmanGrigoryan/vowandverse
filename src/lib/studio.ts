import { z } from "zod";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import {
  addDays, checkMove, dayState, dayString, isSpam, paginate, parseDay, slugify, todayIn, validEmail, validGuests, validMessage, validName, validNote, validPhone, validSlug, validVenue,
  type InquiryStatus,
} from "@/lib/rules";

export class StudioError extends Error {
  constructor(public code: "INVALID" | "NOT_FOUND" | "DATE_PAST" | "DATE_UNAVAILABLE" | "TOO_MANY" | "BAD_STATE" | "DUPLICATE" | "BLOCK_CONFLICT" | "SPAM", public detail?: string) {
    super(code);
  }
}

type Tx = Prisma.TransactionClient;
const log = (tx: Tx | typeof db, actor: string, action: string, entity: string, entityId?: string, detail?: string) => tx.activityLog.create({ data: { actor, action, entity, entityId, detail } });
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ---- Availability ----

/** Days that cannot be booked in [from, to]: blocked by the studio or already booked. The public calendar only shows "unavailable", never the reason. */
export async function unavailableDays(from: Date, to: Date) {
  const [blocked, booked] = await Promise.all([
    db.blockedDate.findMany({ where: { day: { gte: from, lte: to } }, select: { day: true } }),
    db.inquiry.findMany({ where: { status: "BOOKED", eventDate: { gte: from, lte: to } }, select: { eventDate: true } }),
  ]);
  return { blocked: new Set(blocked.map((b) => dayString(b.day))), booked: new Set(booked.map((b) => dayString(b.eventDate))) };
}

export async function checkDate(raw: string, now = new Date()) {
  const day = parseDay(raw);
  if (!day) throw new StudioError("INVALID");
  const { blocked, booked } = await unavailableDays(day, day);
  return dayState(day, todayIn(now), blocked, booked);
}

// ---- Inquiries ----

export const inquiryInput = z.object({
  name: z.string().trim(),
  email: z.string().trim(),
  phone: z.string().trim().optional(),
  eventDate: z.string().trim(),
  venue: z.string().trim(),
  guests: z.coerce.number(),
  packageId: z.string().trim().optional(),
  message: z.string().trim(),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
  website: z.string().optional(), // honeypot
});

/** A couple asks about a date. The date must be free (not past, not blocked, not booked); more than 5 inquiries per email per day are refused. */
export async function createInquiry(raw: unknown, now = new Date()) {
  const p = inquiryInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  const i = p.data;
  if (isSpam(i.website)) throw new StudioError("SPAM");
  const day = parseDay(i.eventDate);
  if (!validName(i.name) || !validEmail(i.email) || !validPhone(i.phone ?? "") || !validVenue(i.venue) || !validGuests(i.guests) || !validMessage(i.message) || !day) throw new StudioError("INVALID");
  const state = await checkDate(i.eventDate, now);
  if (state === "PAST" || state === "TOO_FAR") throw new StudioError("DATE_PAST");
  if (state !== "FREE") throw new StudioError("DATE_UNAVAILABLE");
  if (i.packageId && !(await db.package.findFirst({ where: { id: i.packageId, active: true } }))) throw new StudioError("NOT_FOUND");
  const recent = await db.inquiry.count({ where: { email: i.email.toLowerCase(), createdAt: { gte: new Date(now.getTime() - 86_400_000) } } });
  if (recent >= 5) throw new StudioError("TOO_MANY");
  return db.$transaction(async (tx) => {
    const q = await tx.inquiry.create({
      data: { name: i.name, email: i.email.toLowerCase(), phone: i.phone || null, eventDate: day, venue: i.venue, guests: i.guests, packageId: i.packageId || null, message: i.message, locale: i.locale, createdAt: now },
    });
    await log(tx, "customer", "inquiry.created", "Inquiry", q.id, `#${q.inquiryNo} ${i.eventDate}`);
    return q;
  });
}

/**
 * Moves an inquiry along the pipeline. Booking takes the date: it is refused when the day is blocked, and the database's
 * partial unique index guarantees that two simultaneous bookings of one date can never both succeed.
 */
export async function setStatus(id: string, to: InquiryStatus, actor: string) {
  try {
    return await db.$transaction(async (tx) => {
      const q = await tx.inquiry.findUnique({ where: { id } });
      if (!q) throw new StudioError("NOT_FOUND");
      const from = q.status as InquiryStatus;
      if (!checkMove(from, to)) throw new StudioError("BAD_STATE");
      if (to === "BOOKED" && (await tx.blockedDate.findUnique({ where: { day: q.eventDate } }))) throw new StudioError("BLOCK_CONFLICT");
      const res = await tx.inquiry.updateMany({ where: { id, status: from }, data: { status: to } });
      if (res.count === 0) throw new StudioError("BAD_STATE");
      await log(tx, actor, `inquiry.${to.toLowerCase()}`, "Inquiry", id, `#${q.inquiryNo} ${dayString(q.eventDate)}`);
    });
  } catch (e) {
    if (isUnique(e)) throw new StudioError("DATE_UNAVAILABLE");
    throw e;
  }
}

export async function addNote(inquiryId: string, text: string, author: string) {
  if (!validNote(text)) throw new StudioError("INVALID");
  if (!(await db.inquiry.findUnique({ where: { id: inquiryId }, select: { id: true } }))) throw new StudioError("NOT_FOUND");
  await db.inquiryNote.create({ data: { inquiryId, author, text: text.trim() } });
}

export const INQUIRY_PAGE = 10;

export async function listInquiries(o: { status?: InquiryStatus; q?: string; page?: number }) {
  const q = (o.q ?? "").trim();
  const where: Prisma.InquiryWhereInput = {
    ...(o.status ? { status: o.status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { venue: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const total = await db.inquiry.count({ where });
  const pg = paginate(total, o.page ?? 1, INQUIRY_PAGE);
  const rows = await db.inquiry.findMany({ where, include: { package: { select: { nameEn: true } } }, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
  return { rows, total, ...pg };
}

// ---- Calendar (staff) ----

export async function blockDay(raw: string, reason: string, actor: string, now = new Date()) {
  const day = parseDay(raw);
  const why = reason.trim();
  if (!day || why.length < 2 || why.length > 80) throw new StudioError("INVALID");
  if (day.getTime() <= todayIn(now).getTime()) throw new StudioError("DATE_PAST");
  if (await db.inquiry.findFirst({ where: { eventDate: day, status: "BOOKED" } })) throw new StudioError("BLOCK_CONFLICT");
  try {
    await db.$transaction(async (tx) => {
      const b = await tx.blockedDate.create({ data: { day, reason: why } });
      await log(tx, actor, "day.blocked", "BlockedDate", b.id, `${raw} ${why}`);
    });
  } catch (e) {
    if (isUnique(e)) throw new StudioError("DUPLICATE");
    throw e;
  }
}

export async function unblockDay(id: string, actor: string) {
  const b = await db.blockedDate.findUnique({ where: { id } });
  if (!b) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.blockedDate.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "day.unblocked", entity: "BlockedDate", entityId: id, detail: dayString(b.day) } })]);
}

// ---- Public content ----

export const ALBUM_PAGE = 6;

export async function listAlbums(o: { category?: "WEDDING" | "ELOPEMENT" | "ENGAGEMENT"; page?: number; includeHidden?: boolean }) {
  const where: Prisma.AlbumWhereInput = { ...(o.includeHidden ? {} : { published: true }), ...(o.category ? { category: o.category } : {}) };
  const total = await db.album.count({ where });
  const pg = paginate(total, o.page ?? 1, ALBUM_PAGE);
  const rows = await db.album.findMany({ where, include: { _count: { select: { photos: true } } }, orderBy: [{ position: "asc" }, { year: "desc" }], skip: pg.skip, take: pg.take });
  return { rows, total, ...pg };
}

export const getAlbum = (slug: string) => db.album.findFirst({ where: { slug, published: true }, include: { photos: { orderBy: { position: "asc" } }, testimonials: { where: { published: true } } } });
export const featuredAlbums = () => db.album.findMany({ where: { published: true, featured: true }, orderBy: { position: "asc" }, take: 3, include: { _count: { select: { photos: true } } } });
export const activePackages = () => db.package.findMany({ where: { active: true }, orderBy: { position: "asc" } });
export const publishedTestimonials = () => db.testimonial.findMany({ where: { published: true }, orderBy: { position: "asc" } });
export const publishedFaqs = () => db.faq.findMany({ where: { published: true }, orderBy: { position: "asc" } });

// ---- Content management (owner) ----

const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const albumInput = z.object({
  titleEn: text(2, 80), titleNl: text(2, 80), titleFr: text(2, 80),
  storyEn: text(10, 600), storyNl: text(10, 600), storyFr: text(10, 600),
  location: text(2, 80), year: z.coerce.number().int().min(1990).max(2100),
  category: z.enum(["WEDDING", "ELOPEMENT", "ENGAGEMENT"]), palette: z.enum(["blush", "sage", "dusk", "gold", "ocean"]),
  featured: z.boolean().default(false), published: z.boolean().default(true), position: z.coerce.number().int().min(0).max(999).default(0),
});

export async function createAlbum(raw: unknown, actor: string, slugOverride?: string) {
  const p = albumInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  const slug = slugOverride ?? slugify(p.data.titleEn);
  if (!validSlug(slug)) throw new StudioError("INVALID");
  if (await db.album.findUnique({ where: { slug } })) throw new StudioError("DUPLICATE", slug);
  return db.$transaction(async (tx) => {
    const a = await tx.album.create({ data: { ...p.data, slug } });
    await log(tx, actor, "album.created", "Album", a.id, slug);
    return a;
  });
}

export async function updateAlbum(id: string, raw: unknown, actor: string) {
  const p = albumInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  if (!(await db.album.findUnique({ where: { id } }))) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.album.update({ where: { id }, data: p.data }), db.activityLog.create({ data: { actor, action: "album.updated", entity: "Album", entityId: id } })]);
}

export async function deleteAlbum(id: string, actor: string) {
  const a = await db.album.findUnique({ where: { id } });
  if (!a) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.album.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "album.deleted", entity: "Album", entityId: id, detail: a.slug } })]);
}

export const photoInput = z.object({ captionEn: text(2, 100), captionNl: text(2, 100), captionFr: text(2, 100), shape: z.enum(["portrait", "landscape", "square"]), tone: z.coerce.number().int().min(0).max(3) });

export async function addPhoto(albumId: string, raw: unknown, actor: string) {
  const p = photoInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  if (!(await db.album.findUnique({ where: { id: albumId } }))) throw new StudioError("NOT_FOUND");
  const count = await db.photo.count({ where: { albumId } });
  if (count >= 24) throw new StudioError("INVALID");
  await db.$transaction([db.photo.create({ data: { ...p.data, albumId, position: count } }), db.activityLog.create({ data: { actor, action: "photo.added", entity: "Album", entityId: albumId } })]);
}

export async function removePhoto(id: string, actor: string) {
  const ph = await db.photo.findUnique({ where: { id } });
  if (!ph) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.photo.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "photo.removed", entity: "Album", entityId: ph.albumId } })]);
}

export const packageInput = z.object({
  nameEn: text(2, 60), nameNl: text(2, 60), nameFr: text(2, 60),
  blurbEn: text(5, 200), blurbNl: text(5, 200), blurbFr: text(5, 200),
  priceEur: z.coerce.number().min(0).max(100000), hours: z.coerce.number().int().min(1).max(24),
  includesEn: z.string(), includesNl: z.string(), includesFr: z.string(),
  featured: z.boolean().default(false), active: z.boolean().default(true), position: z.coerce.number().int().min(0).max(99).default(0),
});

function packageData(raw: unknown) {
  const p = packageInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  const { priceEur, includesEn, includesNl, includesFr, ...rest } = p.data;
  const inc = [lines(includesEn), lines(includesNl), lines(includesFr)];
  if (inc.some((l) => l.length < 1 || l.length > 10 || l.some((x) => x.length > 100))) throw new StudioError("INVALID");
  return { ...rest, priceCents: Math.round(priceEur * 100), includesEn: inc[0], includesNl: inc[1], includesFr: inc[2] };
}

export async function createPackage(raw: unknown, actor: string) {
  const data = packageData(raw);
  return db.$transaction(async (tx) => {
    const pk = await tx.package.create({ data });
    await log(tx, actor, "package.created", "Package", pk.id, data.nameEn);
    return pk;
  });
}
export async function updatePackage(id: string, raw: unknown, actor: string) {
  const data = packageData(raw);
  if (!(await db.package.findUnique({ where: { id } }))) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.package.update({ where: { id }, data }), db.activityLog.create({ data: { actor, action: "package.updated", entity: "Package", entityId: id } })]);
}

export const testimonialInput = z.object({ couple: text(2, 60), quoteEn: text(10, 400), quoteNl: text(10, 400), quoteFr: text(10, 400), albumId: z.string().optional(), published: z.boolean().default(true) });
export async function createTestimonial(raw: unknown, actor: string) {
  const p = testimonialInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  const t = await db.testimonial.create({ data: { ...p.data, albumId: p.data.albumId || null } });
  await log(db, actor, "testimonial.created", "Testimonial", t.id);
  return t;
}
export async function updateTestimonial(id: string, published: boolean, actor: string) {
  if (!(await db.testimonial.findUnique({ where: { id } }))) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.testimonial.update({ where: { id }, data: { published } }), db.activityLog.create({ data: { actor, action: published ? "testimonial.shown" : "testimonial.hidden", entity: "Testimonial", entityId: id } })]);
}
export async function deleteTestimonial(id: string, actor: string) {
  if (!(await db.testimonial.findUnique({ where: { id } }))) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.testimonial.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "testimonial.deleted", entity: "Testimonial", entityId: id } })]);
}

export const faqInput = z.object({ qEn: text(5, 160), qNl: text(5, 160), qFr: text(5, 160), aEn: text(5, 600), aNl: text(5, 600), aFr: text(5, 600) });
export async function createFaq(raw: unknown, actor: string) {
  const p = faqInput.safeParse(raw);
  if (!p.success) throw new StudioError("INVALID");
  const position = await db.faq.count();
  const f = await db.faq.create({ data: { ...p.data, position } });
  await log(db, actor, "faq.created", "Faq", f.id);
  return f;
}
export async function deleteFaq(id: string, actor: string) {
  if (!(await db.faq.findUnique({ where: { id } }))) throw new StudioError("NOT_FOUND");
  await db.$transaction([db.faq.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "faq.deleted", entity: "Faq", entityId: id } })]);
}

// ---- Dashboard ----

export async function stats(now = new Date()) {
  const today = todayIn(now);
  const [byStatus, upcoming, last30, blocked] = await Promise.all([
    db.inquiry.groupBy({ by: ["status"], _count: true }),
    db.inquiry.findMany({ where: { status: "BOOKED", eventDate: { gt: today } }, orderBy: { eventDate: "asc" }, take: 5, select: { id: true, name: true, eventDate: true, venue: true } }),
    db.inquiry.count({ where: { createdAt: { gte: addDays(today, -30) } } }),
    db.blockedDate.count({ where: { day: { gt: today } } }),
  ]);
  const c = Object.fromEntries(byStatus.map((s) => [s.status, s._count])) as Partial<Record<InquiryStatus, number>>;
  const total = byStatus.reduce((a, s) => a + s._count, 0);
  const booked = c.BOOKED ?? 0;
  return { counts: c, total, upcoming, last30, blocked, conversion: total === 0 ? 0 : Math.round((booked / total) * 100) };
}
