import { describe, expect, it } from "vitest";
import {
  STATUSES, addDays, addMonths, checkMove, dayState, dayString, isSpam, monthGrid, nextStatuses, paginate, parseDay, slugify, todayIn,
  validEmail, validGuests, validMessage, validPhone, validSlug,
} from "./rules";

describe("inquiry pipeline", () => {
  it("allows exactly the documented moves", () => {
    const allowed: Record<string, string[]> = {
      NEW: ["CONTACTED", "QUOTED", "BOOKED", "DECLINED"], CONTACTED: ["QUOTED", "BOOKED", "DECLINED"], QUOTED: ["BOOKED", "DECLINED"], BOOKED: ["DECLINED"], DECLINED: ["NEW"],
    };
    for (const a of STATUSES) for (const b of STATUSES) expect(checkMove(a, b)).toBe(allowed[a].includes(b));
    expect(nextStatuses("DECLINED")).toEqual(["NEW"]);
  });
});

describe("validation", () => {
  it("checks emails, phones, guests and messages", () => {
    expect(validEmail("a@b.co")).toBe(true);
    expect(validEmail("a@b")).toBe(false);
    expect(validPhone("")).toBe(true);
    expect(validPhone("+32 470 12 34 56")).toBe(true);
    expect(validPhone("call me")).toBe(false);
    expect(validGuests(0)).toBe(false);
    expect(validGuests(1000)).toBe(true);
    expect(validGuests(1001)).toBe(false);
    expect(validGuests(10.5)).toBe(false);
    expect(validMessage("too short")).toBe(false);
    expect(validMessage("We would love to talk about our day")).toBe(true);
  });
  it("makes clean slugs", () => {
    expect(slugify("Élise & Tom — Château de Wégimont")).toBe("elise-tom-chateau-de-wegimont");
    expect(slugify("  --Hello--  ")).toBe("hello");
    expect(validSlug("elise-tom")).toBe(true);
    expect(validSlug("Elise Tom")).toBe(false);
    expect(validSlug("a--b")).toBe(false);
  });
  it("flags a filled honeypot as spam", () => {
    expect(isSpam("")).toBe(false);
    expect(isSpam(undefined)).toBe(false);
    expect(isSpam("http://spam")).toBe(true);
  });
});

describe("calendar days", () => {
  it("parses strict days only", () => {
    expect(dayString(parseDay("2040-02-29")!)).toBe("2040-02-29"); // leap year
    expect(parseDay("2041-02-29")).toBeNull();
    expect(parseDay("2040-13-01")).toBeNull();
    expect(parseDay("tomorrow")).toBeNull();
    expect(parseDay("2040-2-3")).toBeNull();
  });
  it("uses the studio time zone for today", () => {
    // 23:30Z on 1 June is already 2 June in Brussels (summer time)
    expect(dayString(todayIn(new Date("2040-06-01T23:30:00Z")))).toBe("2040-06-02");
    expect(dayString(todayIn(new Date("2040-01-01T22:30:00Z")))).toBe("2040-01-01"); // winter: still 1 Jan at 23:30
  });
  it("classifies days: past, too far, booked, blocked, free", () => {
    const today = parseDay("2040-05-10")!;
    const blocked = new Set(["2040-06-01"]);
    const booked = new Set(["2040-06-08", "2040-06-01"]);
    expect(dayState(parseDay("2040-05-10")!, today, blocked, booked)).toBe("PAST"); // today is not bookable
    expect(dayState(parseDay("2040-05-11")!, today, blocked, booked)).toBe("FREE");
    expect(dayState(parseDay("2040-06-01")!, today, blocked, booked)).toBe("BOOKED"); // booked wins over blocked
    expect(dayState(parseDay("2040-06-08")!, today, blocked, booked)).toBe("BOOKED");
    expect(dayState(parseDay("2040-06-02")!, today, new Set(["2040-06-02"]), booked)).toBe("BLOCKED");
    expect(dayState(parseDay("2043-05-10")!, today, blocked, booked)).toBe("FREE");
    expect(dayState(parseDay("2043-05-11")!, today, blocked, booked)).toBe("TOO_FAR");
  });
  it("builds Monday-first month grids", () => {
    const g = monthGrid(2040, 0); // 1 Jan 2040 is a Sunday
    expect(g[0].slice(0, 6).every((c) => c === null)).toBe(true);
    expect(dayString(g[0][6]!)).toBe("2040-01-01");
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(monthGrid(2041, 1).flat().filter(Boolean)).toHaveLength(28);
  });
  it("adds months across year ends and days across month ends", () => {
    expect(addMonths(2040, 11, 2)).toEqual({ year: 2041, month0: 1 });
    expect(addMonths(2040, 0, -1)).toEqual({ year: 2039, month0: 11 });
    expect(dayString(addDays(parseDay("2040-02-28")!, 2))).toBe("2040-03-01");
  });
});

describe("pagination", () => {
  it("clamps pages", () => {
    expect(paginate(0, 1, 10)).toEqual({ page: 1, pages: 1, skip: 0, take: 10 });
    expect(paginate(25, 3, 10)).toEqual({ page: 3, pages: 3, skip: 20, take: 10 });
    expect(paginate(25, 99, 10).page).toBe(3);
    expect(paginate(25, -4, 10).page).toBe(1);
    expect(paginate(25, NaN, 10).page).toBe(1);
  });
});
