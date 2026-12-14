# 04 — Roadmap & Task Plan

Work top to bottom. Each task is sized to be finished (code + verify + update `../memory.md`) in one sitting.
✅ = done, ⏳ = in progress, ☐ = todo.

## Phase 0: Foundation ✅
- ✅ Express + Mongoose + Atlas backend, security middleware, health + summary API
- ✅ Angular + Material + Bootstrap dashboard, Docker Compose (one command)
- ✅ AGENT.md / CLAUDE.md / memory.md / docs

## Phase 1: MVP (goods down trips, one corridor) ✅ built 2026-12-14
### 1a. Accounts
- ✅ `mail` module: nodemailer (Hostinger SMTP) transport, OTP template (en/hi), `npm run mail:test`, dev console fallback *(SMTP login verified 2026-12-14; nodemailer installed)*
- ✅ `User` + `OtpRequest` models, **email** OTP `/auth/otp/request|verify`, `/auth/refresh|logout`, JWT + httpOnly refresh cookie, `PLATFORM_OWNER_EMAIL` → admin
- ✅ Frontend: login page (email → 6-digit OTP), auth service/interceptor/guards, profile page (name, **phone required**, language)
### 1b. Vehicles & trips
- ✅ `Location` model + seed Indian cities (en + hi names, lat/lng) + `/locations?q=` autocomplete
- ✅ Split the current `Vehicle` into `Vehicle` + `Trip`; migrate seed script; rebuild `summary` on `Trip` and move it to `/admin/summary`
- ✅ Vehicles CRUD (API + "My vehicles" page)
- ✅ Post trip / edit / close / repost (API + `/post`, `/my/trips` pages)
- ✅ Trip expiry job (cron in the API process, or a Mongo TTL-driven status update)
### 1c. Discovery & contact
- ✅ `/trips/search` + search home page (from/to/date chips, filters, result cards)
- ✅ Public trip page `/trips/:id` + WhatsApp share message
- ✅ `/trips/:id/contact` → Enquiry + call/WhatsApp buttons; per-user daily reveal limit
- ✅ "My enquiries" (customer) / "Who contacted me" (driver)
### 1d. Trust
- ✅ RC upload (local Docker volume, multer) + admin verification queue → "Verified" badge
- ✅ Reviews after an enquiry ("Kaam bana?" prompt), user rating aggregate
- ✅ Reports + admin moderation (hide trip, block user)
### 1e. Polish & launch
- ✅ i18n Hindi + English for all screens: built-in lightweight `I18nService` + `t` pipe (instead of Transloco: no extra dependency, instant switch). `npm run i18n:check` keeps keys in sync
- ✅ PWA: manifest, SVG + PNG icons (192/512, maskable, apple-touch), Angular service worker, update prompt. ☐ Lighthouse audit not done yet
- ✅ Branding: rename UI to **KhaliGaadi**, logo, colours (Material custom theme), tagline
- ✅ Legal pages: Terms, Privacy Policy (DPDP), Prohibited goods, Grievance officer contact
- ✅ API end-to-end script (`khali-gadi-back/scripts/e2e-api.mjs`, 68 checks: auth, profile, search, contact, enquiries, reviews, vehicles/RC, trips, alerts, reports, admin, sessions). ☐ Frontend unit tests, CI

## Phase 2: Liquidity & retention (free items partly built 2026-12-14)
- ✅ Load requests + alerts (**email** now; WhatsApp/SMS/push from the backlog)
- ✅ Corridor matching (pickup/drop along the route, via-cities, geo radius)
- ✅ Vehicle model catalogue (72 common Indian goods vehicles) with free text for unlisted models; admin sees typed models to extend the list *(2026-12-14)*
- ✅ Vehicle photo tour: 5 guided photos (front, side, back, cargo, cabin), in-browser plate/face blur, EXIF/GPS stripped, admin review, gallery + full-screen viewer; illustration fallback per vehicle type *(2026-12-14)*
- ☐ 360° spin from a 15-second walk-around video (ffmpeg frames, free) — later
- ☐ Marathi / Gujarati / Punjabi / Tamil etc. based on launch corridor
- ☐ SEO route pages ("Pune to Mumbai return truck") *(needs SSR/prerender again; SSR was removed in favour of a static SPA)*
- ☐ Fleet owner accounts (multiple drivers/vehicles, dispatcher role)

## Phase 3: Monetisation & scale
- ☐ Optional booking with advance payment / escrow (needs legal + payments review)
- ☐ Insurance partner for goods in transit (affiliate)
- ☐ Native app via Capacitor if PWA limits appear (background notifications, call log)
- ☑ Passenger return trips (2026-12-14, owner moved it forward, D17): taxis + private carpool at capped cost, RC-verified only, Goods/Passengers search filter, seats filter
- ☐ Passenger follow-ups: permit/insurance document check for taxis, per-state carpool rules (legal review ⚖️), seat booking count/"seats left" updates, women-only rides option

## Backlog: paid / external services
- AI-generated vehicle images / "virtual tour" from a model name (e.g. Gemini): **not recommended** (shows a vehicle that is not the owner's, paid API, brand issues). Real owner photos are used instead.
Not to be built until the owner explicitly moves an item out of the backlog. Design code with interfaces so each one is a swap, not a rewrite.

| Item | Replaces (current free solution) | Swap point |
|---|---|---|
| **Firebase phone OTP** (or MSG91/Twilio SMS) | Email OTP via Hostinger SMTP | `OtpChannel` + `User.authProviders`; verify `phone` → `phoneVerifiedAt` |
| Object storage (S3 / Cloudinary) | Docker volume uploads | storage interface in `uploads` |
| WhatsApp Business API (alerts, post-by-WhatsApp) | Email alerts + WhatsApp share links (`wa.me`, free) | `notifications` channel |
| Push via FCM | Email (optionally free self-hosted Web Push/VAPID) | `notifications` channel |
| Masked calling (Exotel/Knowlarity) | Direct number reveal + limits | `/trips/:id/contact` response |
| Sentry / hosted monitoring | pino logs + `docker compose logs` | logger |
| Razorpay (boosts, subscriptions) | Free for everyone | `billing` module (new) |
| KYC API (DL/Aadhaar) | Manual RC review by admin | `kyc` module |
| Hosting/domain/HTTPS for production | Local Docker | deploy docs |

## Definition of done (every task)
1. Code follows `../AGENT.md` conventions; inputs validated; no phone numbers leaked.
2. `npm run check` (back) and `npx ng build` (front) pass; `docker compose up -d --build` works.
3. `../memory.md` updated (Done / Next / Decisions).
