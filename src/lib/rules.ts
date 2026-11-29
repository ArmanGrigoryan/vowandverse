// Pure business rules for the studio site (no database): inquiry validation, calendar days and availability,
// the inquiry pipeline, slugs and pagination. Covered by rules.test.ts.

export type InquiryStatus = "NEW" | "CONTACTED" | "QUOTED" | "BOOKED" | "DECLINED";
export const STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "QUOTED", "BOOKED", "DECLINED"];

const NEXT: Record<InquiryStatus, InquiryStatus[]> = {
  NEW: ["CONTACTED", "QUOTED", "BOOKED", "DECLINED"],
  CONTACTED: ["QUOTED", "BOOKED", "DECLINED"],
  QUOTED: ["BOOKED", "DECLINED"],
  BOOKED: ["DECLINED"], // a booking can be cancelled, which frees the date
  DECLINED: ["NEW"], // reopening
};
export const checkMove = (from: InquiryStatus, to: InquiryStatus) => NEXT[from].includes(to);
export const nextStatuses = (from: InquiryStatus) => NEXT[from];

// ---- Validation ----

export const validName = (s: string) => s.trim().length >= 2 && s.trim().length <= 80;
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim()) && s.trim().length <= 120;
export const validPhone = (s: string) => s.trim() === "" || /^\+?[0-9 ()./-]{6,20}$/.test(s.trim());
export const validVenue = (s: string) => s.trim().length >= 2 && s.trim().length <= 120;
export const validGuests = (n: number) => Number.isInteger(n) && n >= 1 && n <= 1000;
export const validMessage = (s: string) => s.trim().length >= 10 && s.trim().length <= 1000;
export const validNote = (s: string) => s.trim().length >= 2 && s.trim().length <= 500;
export const validSlug = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60;

/** Lowercase, accent-free, hyphenated slug ("Élise & Tom" -> "elise-tom"). */
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Bots fill hidden fields: any value in the honeypot means the request is dropped as spam. */
export const isSpam = (honeypot: string | null | undefined) => (honeypot ?? "").trim() !== "";

// ---- Calendar days (always "YYYY-MM-DD" strings or UTC-midnight Dates, so time zones never shift a wedding day) ----

/** Parses a strict calendar day; null for garbage or days that do not exist (2040-02-30). */
export function parseDay(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return dayString(d) === s.trim() ? d : null;
}
export const dayString = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
/** Today as a UTC-midnight date in the studio's time zone. */
export function todayIn(now: Date, tz = "Europe/Brussels"): Date {
  return parseDay(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now))!;
}

export type DayState = "FREE" | "BLOCKED" | "BOOKED" | "PAST" | "TOO_FAR";
export const MAX_YEARS_AHEAD = 3;

/** A wedding date must be after today, within three years, not blocked and not already booked. */
export function dayState(day: Date, today: Date, blocked: ReadonlySet<string>, booked: ReadonlySet<string>): DayState {
  if (day.getTime() <= today.getTime()) return "PAST";
  if (day.getTime() > Date.UTC(today.getUTCFullYear() + MAX_YEARS_AHEAD, today.getUTCMonth(), today.getUTCDate())) return "TOO_FAR";
  const k = dayString(day);
  if (booked.has(k)) return "BOOKED";
  if (blocked.has(k)) return "BLOCKED";
  return "FREE";
}

/** Weeks (Monday first) of a month; days outside the month are null. */
export function monthGrid(year: number, month0: number): (Date | null)[][] {
  const first = new Date(Date.UTC(year, month0, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const cells: (Date | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(Date.UTC(year, month0, i + 1)))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Month offset from a base month: (2040, 11) + 2 -> (2041, 1). */
export function addMonths(year: number, month0: number, n: number): { year: number; month0: number } {
  const t = year * 12 + month0 + n;
  return { year: Math.floor(t / 12), month0: ((t % 12) + 12) % 12 };
}

// ---- Lists ----

export function paginate(total: number, page: number, per: number) {
  const pages = Math.max(1, Math.ceil(total / per));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { page: p, pages, skip: (p - 1) * per, take: per };
}
