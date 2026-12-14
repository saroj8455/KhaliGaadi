# CLAUDE.md

**Start every session by reading `AGENT.md` (architecture, file map, conventions) and `memory.md` (state, decisions, next tasks).**
For product questions or new features, read `docs/README.md` and the relevant doc (scope `02`, data model/API `03`, tasks + backlog `04`, legal `05`, decisions `07`).

## Rules for Claude in this repo
1. Secrets live only in the root `WayBack/.env`. Never print, commit, or copy its values; read key names only. Document new keys in `.env.example`.
2. Database is **MongoDB Atlas**. Do not add a local mongo container or fall back to localhost.
3. **No paid or third-party SaaS** (Firebase, SMS, S3, Sentry, WhatsApp API, payments…) unless the owner moves it out of the backlog (`docs/04-roadmap.md`). Free OSS libs + Atlas + Hostinger SMTP only.
4. UI = Angular Material components + Bootstrap **grid/utilities only**, styled with the KhaliGaadi design system in `khali-gadi-front/src/styles.scss` (Inter, navy/saffron, `kg-*` classes). No other UI libraries without asking.
5. **Every user-facing string is translated**: add keys to both `core/i18n/en.ts` and `hi.ts`; run `npm run i18n:check` (front).
6. Backend: `modules/<feature>/` with routes + service, zod validation via `validate()`, `ApiError` for errors. Keep `khali-gadi-front/src/app/core/models.ts` in sync with API responses.
7. Product guardrails: goods trips **and** passenger trips (taxis with a commercial permit + private-car carpool at cost, `docs/07` D17). Never passengers in goods vehicles; passenger trips only for RC-verified vehicles; private cars: seat sharing only, per-seat price capped server-side. Phone/email never in public or unauthenticated responses; plates masked publicly (`docs/05`).
8. After finishing (or pausing) a task, **update `memory.md`** (Done / Next / Decisions with dates) and tick `docs/04-roadmap.md`.
9. Verify before claiming done: `npm run check` (back), `npx ng build` + `npm run i18n:check` (front), `docker compose up -d --build`. For API changes run the e2e script (see AGENT.md).
10. Commit/push only when the owner asks. Demo data uses `*.local` emails (never mailed); never send real emails during tests except to `MAIL_TEST_TO`.

## Quick commands
| Task | Command |
|---|---|
| **Whole stack** | `docker compose up -d --build` → http://localhost:4200 |
| Logs / stop | `docker compose logs -f backend` / `docker compose down` |
| Demo data | `docker compose exec backend node scripts/seed.js` (`--reset` to recreate) |
| SMTP test | `docker compose exec backend node scripts/mail-test.js` |
| Backend dev | `cd khali-gadi-back && npm run dev` (dev mode prints OTPs to the log) |
| Frontend dev | `cd khali-gadi-front && npm start` → http://localhost:4200 (stop docker frontend first) |
| Frontend build / i18n | `cd khali-gadi-front && npx ng build && npm run i18n:check` |

## Git
Single monorepo at `WayBack/` → https://github.com/saroj8455/KhaliGaadi (public, branch `main`). The repo is **public**: before every commit check that no `.env` value, Atlas URI or personal email is staged. `.env`, `uploads/`, `.qodo/` are ignored.
