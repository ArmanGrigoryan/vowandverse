import "dotenv/config";
import pg from "pg";

/** Removes the inquiries, albums and blocked days an e2e run created. */
export async function cleanup() {
  const c = new pg.Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await c.connect();
  try {
    await c.query(`delete from "Inquiry" where name like 'E2E%'`);
    await c.query(`delete from "Album" where "titleEn" like 'E2E%'`);
    await c.query(`delete from "BlockedDate" where reason like 'E2E%'`);
  } finally {
    await c.end();
  }
}

/** A day the seed has already booked (so the tests do not depend on today's date). */
export async function seededBookedDay(): Promise<string> {
  const c = new pg.Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await c.connect();
  try {
    const r = await c.query(`select to_char("eventDate", 'YYYY-MM-DD') as d from "Inquiry" where status = 'BOOKED' and name not like 'E2E%' and "eventDate" > current_date order by "eventDate" limit 1`);
    return r.rows[0].d as string;
  } finally {
    await c.end();
  }
}
