# AGENT.md: KhaliGaadi (WayBack workspace)

Guide for any AI agent or developer picking up this repo. Read this, then `memory.md` (current state + next tasks).
Product plan, scope, legal and roadmap: **`docs/`** (start at `docs/README.md`; task list in `docs/04-roadmap.md`).

## What this is
**KhaliGaadi** (खाली गाड़ी, "empty vehicle"): drivers whose vehicle returns empty (the *down trip*) post the route;
customers on that route find it and contact the driver directly (call/WhatsApp) to send **goods**.
Goods trips plus passenger trips (taxi with permit, or private carpool at capped cost; RC-verified vehicles only); never passengers in goods vehicles (`docs/05`, `docs/07` D17). No payments, commission or paid third-party services (`docs/07` D10).

## Layout
```
WayBack/
├── .env                 # REAL secrets (git-ignored). Single env source for backend + docker. Template: .env.example
├── docker-compose.yml   # backend (:5000) + frontend nginx (:4200, proxies /api). DB = MongoDB Atlas. Volume `uploads`
├── AGENT.md / CLAUDE.md / memory.md
├── docs/                # vision, MVP scope, architecture, roadmap (+ backlog), legal, GTM, decisions
├── khali-gadi-back/     # Node 22 + Express 4 + Mongoose 9 (ESM, plain JS)
└── khali-gadi-front/    # Angular 17 standalone SPA + Angular Material (M2 theme) + Bootstrap grid/utilities, PWA
```

## Run / test
```bash
docker compose up -d --build                     # everything → http://localhost:4200  (API also on :5000/api/v1)
docker compose exec backend node scripts/seed.js # demo drivers/vehicles/trips (add --reset to recreate; real users untouched)
docker compose exec backend node scripts/mail-test.js   # sends a test email to MAIL_TEST_TO
docker compose logs -f backend                   # API logs
```
Local dev with hot reload: `cd khali-gadi-back && npm run dev` (port from .env, NODE_ENV=development prints OTPs in the log)
and `cd khali-gadi-front && npm start` (http://localhost:4200, proxies /api → :5000). Stop the docker frontend first (same port).

**Admin access:** log in with the email in `PLATFORM_OWNER_EMAIL` → that account gets the `admin` role → menu → Admin.

### Verification commands
| What | Command |
|---|---|
| Backend syntax | `cd khali-gadi-back && npm run check` |
| Backend end-to-end API (68 checks) | start a **dev** API on :5001 logging to a file, then `node scripts/e2e-api.mjs <logfile> file:///<abs path>/khali-gadi-back` (uses `*.local` emails, cleans up after itself) |
| Frontend build | `cd khali-gadi-front && npx ng build` |
| Translations complete | `cd khali-gadi-front && npm run i18n:check` |
| Containers | `docker compose up -d --build` then open :4200 |

## Backend (`khali-gadi-back/src`)
| Path | Purpose |
|---|---|
| `server.js` | connect DB → `prepareDatabase()` (legacy cleanup + `syncIndexes`) → seed cities → verify SMTP → listen → start jobs |
| `app.js` | helmet, CORS allow-list, rate limit `/api`, json 100kb, cookie-parser, mongo-sanitize, hpp, compression, morgan |
| `config/env.js` | loads **root** `../.env`, validates with zod (secrets ≥32 chars), exits on bad config |
| `models/` | `User`, `Auth` (OtpRequest, Session), `Location`, `Vehicle`, `Trip`, `Place` (embedded city), `Engagement` (Enquiry, Review, Report, LoadRequest, SearchLog) |
| `middlewares/auth.js` | `requireAuth`, `optionalAuth`, `requireAdmin`, `requireCompleteProfile` (name+phone → else 409 `PROFILE_INCOMPLETE`) |
| `modules/auth` | email OTP (HMAC-hashed, 10 min, 5 attempts, 60 s cooldown, 5/h), JWT access 15 min, opaque refresh token in httpOnly cookie `kg_rt` (path `/api/v1/auth`, rotated, stored hashed in `Session`) |
| `modules/mail` | nodemailer pooled SMTP (Hostinger) + bilingual HTML templates. `*.local` addresses are never mailed (demo/test) |
| `modules/locations` | 116 Indian cities (en + hi + lat/lng) upserted on start; `/locations?q=` autocomplete |
| `modules/vehicles` | CRUD, Indian plate validation, RC upload (multer, magic-byte sniff, 5 MB, private volume), RC view (owner/admin) |
| `modules/trips` | post/edit/status/repost, **search** (exact city + via cities + route order + optional 50 km nearby radius, date overlap, ranking), contact (number reveal → Enquiry + email to driver), load-request matching |
| `modules/enquiries`, `reviews`, `reports`, `load-requests`, `admin`, `meta`, `users` | as named; admin = summary, RC verification queue, reports moderation, user block |
| `jobs/scheduler.js` | every 30 min: expire trips, expire alerts, send "Did it work out?" follow-up emails |
| `scripts/` | `seed.js`, `mail-test.js`, `e2e-api.mjs`, `check-syntax.js` |

### API (base `/api/v1`, envelope `{ success, data }` or `{ success:false, message, code?, details? }`)
`GET /health` · `GET /meta` · `POST /auth/otp/request|otp/verify|refresh|logout` · `GET|PATCH /users/me` · `POST /users/me/logout-all` · `GET /users/:id` (public)
`GET /locations?q=` · `GET /locations/:id` · `GET|POST /vehicles` · `PATCH|DELETE /vehicles/:id` · `POST|GET /vehicles/:id/rc` · `GET /vehicles/models` (public catalogue) · `POST|GET|DELETE /vehicles/:id/photos/:slot` (slot = front|side|back|cargo|cabin; GET ?size=sm|lg, owner/admin) · `GET /media/vehicles/:file` (public, approved photos only)
`GET /trips/search?from&to&date&flex&kind&type&seats&nearby&page` · `GET /trips/latest?kind` · `GET /trips/fare-cap?from&to&via` (private carpool per-seat cap) · `GET /trips/mine` · `POST /trips` · `GET|PATCH /trips/:id` · `PATCH /trips/:id/status` · `POST /trips/:id/repost` · `POST /trips/:id/contact`
`GET /enquiries?as=customer|driver` · `PATCH /enquiries/:id/outcome` · `POST /reviews` · `POST /reports` · `GET|POST /load-requests` · `PATCH|DELETE /load-requests/:id`
`GET /admin/summary|verifications|photos|unlisted-models|reports|users` · `PATCH /admin/vehicles/:id/rc|vehicles/:id/photos/:slot|reports/:id|users/:id|trips/:id`

**Privacy rules (tested):** phone/email never appear in public responses; plates are masked publicly (`MH12 •• 1234`) and shown in full after contact, to owner and admin.

## Frontend (`khali-gadi-front/src`)
| Path | Purpose |
|---|---|
| `styles.scss` | **Design system**: Material M2 theme (navy `#14306b` primary, saffron `#ff7a00` accent), Inter + Noto Sans Devanagari typography, tokens (`--kg-*`), utility classes (`kg-card`, `kg-pill`, `kg-route`, …) |
| `app/app.config.ts` | router (input binding), HttpClient + `authInterceptor`, native date adapter (en-IN), APP_INITIALIZER session restore, service worker |
| `app/app.component.*` | sticky header (logo, nav, language toggle, Post trip, account menu), footer, mobile bottom nav, SW update prompt |
| `app/core/` | `models.ts` (mirror of API DTOs), `services/api.service.ts` (**all HTTP**), `auth.service.ts`, `notify.service.ts` (toasts + **error dialog for every API failure**), `loading.service.ts` (`SKIP_LOADER`, `REQUEST_TIMEOUT` contexts), `loading.interceptor.ts` (timeout + loader + cancel, runs before auth), `auth.interceptor.ts`, `global-error-handler.ts`, `guards.ts`, `util.ts`, `i18n/` |
| `app/core/i18n/` | `en.ts` / `hi.ts` dictionaries, `I18nService` (lang signal, `t()`, `city()`, `date()`, `money()`), `t` pipe |
| `app/shared/` | `kg-logo`, `kg-city` (autocomplete), `kg-trip-card`, `kg-stars`, `kg-search-form`, dialogs (confirm, report, review, date), `kg-vehicle-art` (type illustration), `PhotoViewerComponent` (full-screen tour), `kg-global-loader`, `ErrorDialogComponent`, `material.ts` |
| `app/features/` | `home`, `search`, `trip-detail`, `login`, `profile`, `post-trip`, `my-trips`, `vehicles`, `enquiries`, `alerts`, `admin` (English-only), `public-profile`, `legal` (terms/privacy/prohibited/safety) |
| `nginx.conf`, `Dockerfile` | multi-stage build → nginx; `/api/` proxied to `backend:5000`; SPA fallback; SW files not cached |

Routes: `/`, `/search`, `/trips/:id`, `/u/:id`, `/login`, `/profile`, `/post[?edit=id]`, `/my/trips`, `/my/vehicles`, `/my/enquiries[?tab=received]`, `/my/alerts`, `/admin[?tab=]`, `/legal/:page`.

## Conventions (follow these)
- **Env:** only the root `.env`. New variable → `config/env.js` schema **and** `.env.example`. Never print secret values.
- **Backend:** ESM with `.js` import extensions. New feature = `modules/<name>/` (routes + service), mounted in `routes/index.js`. Validate all input with zod via `validate()`; read `req.validated`. Throw `ApiError` (give a `code` when the UI needs to react). Wrap async handlers with `asyncHandler`. PATCH schemas must not use `.default()` (zod 4 fills defaults into missing keys).
- **Never pass raw request objects into Mongo filters** (mongoose `sanitizeFilter` is OFF because it breaks our own `$` operators).
- **Frontend:** standalone components with inline templates, signals, `@if/@for`. HTTP only via `ApiService`. **Every user-facing string goes through `t`** with keys in both `en.ts` and `hi.ts` (`npm run i18n:check`). Cities via `i18n.city()`, dates via `i18n.date()`, money via `i18n.money()`.
- **UI:** Material components + Bootstrap grid/utilities only. Use the `kg-*` classes and tokens from `styles.scss`; keep component styles small. Inter is self-hosted (no Google Fonts/CDN).
- **No paid/external SaaS** unless the owner moves it out of the backlog (`docs/04-roadmap.md`).

## Known notes
- SSR was removed (2026-12-14): nginx serves a static SPA. Unused deps (`@angular/ssr`, `@angular/platform-server`, `express`) remain in front `package.json` and can be removed.
- Initial bundle ≈ 907 kB raw / 171 kB gzipped (Material theme + fonts). Budget warning at 1 MB.
- Express pinned to v4 (express-mongo-sanitize/hpp mutate `req.query`).
- Demo data: users with `isDemo: true` and `@demo.khaligaadi.local` emails. Admin "Users" tab labels them.
- `khali-gadi-front` has its own `.git` (from the Angular CLI). The root and backend are not git repos yet; decide the repo layout before the first push (see `memory.md`).
