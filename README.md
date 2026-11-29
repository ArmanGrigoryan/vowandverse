# Vow & Verse – wedding photography portfolio

A demo studio website for a fictional Belgian wedding photographer: a story-driven portfolio, clear packages, an availability calendar that closes a date for good once it is booked, and a studio dashboard that turns inquiries into bookings.

All people, venues and prices are fictional. **The demo ships no real photographs:** frames are generated sample art, clearly labelled as such. No emails are sent.

## Features

**Public site (EN / NL / FR)**
- Home with featured stories, how booking works, packages and testimonials; portfolio with category filter and pagination; album pages with a keyboard-accessible photo viewer (native `<dialog>`, arrow keys, Esc, focus returns to the photo that opened it).
- Packages with what is included; FAQ (with matching FAQPage structured data).
- **Availability calendar** (month by month, server-rendered): booked and blocked days show only as "unavailable". Picking a free day pre-fills the inquiry form.
- Inquiry form with server-side validation, a honeypot against bots, a limit of 5 inquiries per email per day and clear error messages in the visitor's language.
- SEO: titles, descriptions, Open Graph, canonical + hreflang, sitemap with every published album, JSON-LD (ProfessionalService, FAQPage). Private areas and the thank-you page are `noindex` and disallowed in `robots.txt`.

**Studio dashboard (`/{lang}/admin`, roles OWNER and STAFF)**
- Dashboard: inquiries by status, booked share, last 30 days, upcoming weddings.
- Inquiries: search, status filter, pagination; detail page with internal notes and the pipeline NEW → CONTACTED → QUOTED → BOOKED / DECLINED (declined can be reopened; a booking can be cancelled, which frees the date).
- Calendar: block days the studio cannot shoot; booked days listed.
- Owner only: albums with photos (one title, story and caption per language, palette, featured, published), packages (price, hours, included items per language), testimonials, FAQ, activity log. STAFF can only work inquiries and the calendar.

## Rules (tested)
- **One wedding per day.** A date can be booked once: the service refuses a second booking and a PostgreSQL partial unique index backs it up (5 simultaneous bookings of one date → exactly 1 succeeds; the index also refuses a second BOOKED row when the service is bypassed).
- A date must be after today, within three years, not blocked and not booked; blocking a booked day, or booking a blocked day, is refused.
- Dates are plain calendar days in the studio's time zone, so a wedding never shifts by a day.
- Unpublished albums and inactive packages are invisible to the public; slugs are unique and accent-free.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js v5 · Zod · Vitest · Playwright. Dictionaries are generated from `scripts/dictionary.py` (one row per key with EN/NL/FR, so the languages cannot drift) and checked by `scripts/check-i18n.mjs`.

## Run locally
```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy
npx prisma db seed          # demo data; also resets it
npm run dev
```
Demo logins (fake, password `demo1234`): `owner@vowandverse.demo`, `staff@vowandverse.demo`.

## Tests
```bash
npx vitest run              # 10 rule unit tests + 17 integration tests (use the configured database)
npm run build && npx playwright test
BASE_URL=https://your-deployment.vercel.app npx playwright test
node scripts/check-i18n.mjs
```

## Deploy
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL`.

## Limitations
No real photo upload (generated sample frames; an upload/CDN would plug into the album admin); no emails (inquiries are read in the dashboard); no online payments or contracts; menu/page copy outside the database lives in the dictionaries.
