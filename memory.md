# memory.md: Project state & handoff log

> Update this file at the end of every task/session. Newest entries on top in each section. Dates YYYY-MM-DD.

## Current status (2026-12-14)
**KhaliGaadi Phase 1 MVP + free Phase 2 items are built and running** with `docker compose up -d --build` → http://localhost:4200.
Atlas db `khali_gadi` holds 116 cities + demo data (6 demo drivers, 6 vehicles, 36 trips; `isDemo: true`, `*.local` emails).
Verified: backend e2e script 68/68 passed (dev API), production build OK, containers healthy, SMTP ready, test email delivered to `MAIL_TEST_TO`,
UI screenshots checked (desktop + mobile 390px + Hindi). **Owner is now testing in the browser; next is commit + push to GitHub.**

## Next tasks (pick from the top)
1. [ ] **Owner browser test** → collect feedback and fix. Test path: log in with own email (OTP via Hostinger) → profile (name + phone) → add vehicle → upload RC → post trip → open trip in another browser/incognito with a second email → show number → enquiries → rate. Owner email (`PLATFORM_OWNER_EMAIL`) gets the Admin menu.
2. [ ] **Git + GitHub push** (owner asked to do this after testing). Decide the layout: recommended a single monorepo at `WayBack/` (move or remove `khali-gadi-front/.git`, keeping its 1 commit is optional), `.gitignore` already covers `.env`, `node_modules`, `uploads`. Needs the GitHub repo URL from the owner. Never commit `.env`.
3. [ ] Owner answers open questions in `docs/07` (launch corridor, vehicle scope, brokers/agents, domain + trademark).
4. [ ] Polish: PNG app icons (192/512) for full PWA install support on all Androids, Lighthouse audit, remove unused SSR deps from front `package.json`, frontend unit tests, CI.
5. [ ] Phase 2 remaining free items: more languages (Marathi/Gujarati…), fleet owner accounts, SEO route pages (needs SSR again).
6. [ ] Production deploy plan (HTTPS → set `COOKIE_SECURE=true`, `APP_URL`, `CORS_ORIGINS`; Hostinger VPS is an option). Separate Atlas db for prod.

## In progress
_(nothing)_

## Done
- 2026-12-14: **Phase 1 + Phase 2 (free) implemented.**
  - Backend: email-OTP auth (HMAC-hashed OTP, cooldown/limits, JWT 15 min + rotating httpOnly refresh cookie, sessions, logout-all), users/profile (Indian phone normalisation), 116-city `Location` master with Hindi names + geo, vehicles + RC upload to private volume, trips (post/edit/status/repost/expiry), search (exact + via cities + route order + 50 km nearby + date overlap + ranking), contact/number reveal → enquiry + email to driver, enquiries/outcome, reviews + rating aggregate, reports + admin moderation, load-request alerts (email on matching trip), follow-up emails, admin summary/verifications/users, meta, seed, mail-test, e2e script. Legacy Phase-0 docs auto-removed.
  - Frontend: KhaliGaadi brand (logo, navy/saffron Material theme, self-hosted Inter + Noto Sans Devanagari), Hindi/English runtime i18n, home, search, trip detail, login (OTP), profile, post/edit trip, my trips, vehicles (RC upload/view), enquiries (+rate), route alerts, public profile, admin console, legal pages (terms, privacy/DPDP, prohibited goods, safety), mobile bottom nav, PWA (manifest + service worker + update prompt).
  - Docker: `uploads` volume, nginx upload limit + SW no-cache, SSR removed.
- 2026-12-14: Root `.env` got `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HMAC_SECRET` (generated, 64 chars), `APP_URL`, `COOKIE_SECURE=false`.
- 2026-12-14: `docs/` (README + 01–07) written; owner decisions recorded (email OTP, no paid services).
- 2026-12-14: Phase 0: Express/Mongoose/Atlas backend, security middleware, Docker Compose full stack, Angular + Material + Bootstrap.

## Decisions log
- 2026-12-14: SSR removed; static SPA + service worker behind nginx (D13). Own i18n instead of Transloco (D12). Roles = `user` + `admin` only (D14). Limits in D15.
- 2026-12-14: Mongoose `sanitizeFilter` turned OFF: it blocked our own `$lte/$gt` queries. Protection = express-mongo-sanitize + zod-typed inputs; never pass raw request objects into filters.
- 2026-12-14: zod 4 applies `.default()` inside `.partial()`, so PATCH schemas are written without defaults (trips PATCH bug found and fixed in e2e).
- 2026-12-14: **Owner decision:** email OTP via Hostinger SMTP now (Firebase/phone OTP later). No paid/external services in the current phase (see `docs/04-roadmap.md` → Backlog).
- 2026-12-14: Goods-only product, discovery + direct contact, Hindi+English, brand KhaliGaadi (docs/07 D1–D15).
- 2026-12-14: Express 4 (not 5) for express-mongo-sanitize/hpp compatibility. Env loaded only from root `.env`.

## Gotchas
- Root `.env` has SMTP_* (Hostinger 465/SSL), PLATFORM_OWNER_EMAIL, MAIL_TEST_TO, JWT/OTP secrets. Never print values.
- In Docker (`NODE_ENV=production`) OTPs are only emailed, never logged. For local testing without email run the API in dev mode or use a `*.local` address in dev (OTP printed in the log).
- Refresh cookie is `SameSite=Strict`, path `/api/v1/auth`, `Secure` only when `COOKIE_SECURE=true` (needs HTTPS).
- Service worker caches the app shell: after a rebuild the browser shows "A new version is available → Reload".
- Docker frontend and `ng serve` both use port 4200. Run one at a time.
- Headless Chrome on Windows won't render < ~500px windows; use DevTools `Emulation.setDeviceMetricsOverride` for mobile screenshots.
- Atlas: IP must be whitelisted; URL-encode special chars in the password.
