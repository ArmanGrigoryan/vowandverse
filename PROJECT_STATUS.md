# PROJECT_STATUS – 021 Vow & Verse (Wedding Photography Portfolio)

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/vowandverse (branch `main`)
- Live demo: https://vowandverse.vercel.app (Vercel Hobby + Neon free Postgres)
- Demo logins (fake, password `demo1234`): `owner@vowandverse.demo`, `staff@vowandverse.demo`

## Architecture
Album / Photo / Package / Testimonial / Faq (text per language), Inquiry (+ InquiryNote), BlockedDate, ActivityLog. Pure rules in `src/lib/rules.ts` (pipeline, validation, strict calendar days, availability state, month grid, slugs, pagination); `src/lib/studio.ts` is the service layer. Database: partial unique index (one BOOKED inquiry per date) and CHECK constraints.

## Verified (actually run)
- `npx vitest run`: 27 passed (10 rules; 17 integration incl. 5 simultaneous bookings of one date -> 1, the unique index refusing a bypassed second booking, blocked/booked conflicts, spam, rate limit, CRUD, filters, pagination, dashboard).
- Playwright e2e locally: 9 passed (EN/NL/FR + SEO + 404; filter, pagination and the keyboard viewer; calendar states and date prefill; inquiry with spam/taken/invalid; staff login guard and role limits, search, notes, booking closes the date publicly and cancelling reopens it; blocked days; dashboard; owner album with photo, unpublish and delete; FAQ and packages).
- Playwright e2e against the production URL: 9 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma` clean; `node scripts/check-i18n.mjs` ok (227 keys per language). axe-core scan: 0 violations on /en /nl /fr, portfolio, album, packages, FAQ, contact, login, privacy (re-scanned after fixing the calendar roles and a heading level).

## Known limitations
- Generated sample frames instead of photographs; no upload; no emails; no payments.
- Lighthouse not run. Demo and production share one Neon database; `npx prisma db seed` resets it.
