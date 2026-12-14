# 03 — Architecture & Data Model

> **Status 2026-12-14:** Phase 1 and the free Phase 2 items are implemented as described here. `AGENT.md` has the exact file map.

Builds on what already exists (see `../AGENT.md`): Node/Express/Mongoose on MongoDB Atlas, Angular 17 + Material + Bootstrap grid, Docker Compose.

## High-level
```
 Browser / PWA (Angular, Material, Hindi/English)
        │  HTTPS
        ▼
 nginx (static app + /api proxy)  ──►  Express API (/api/v1)  ──►  MongoDB Atlas (existing)
                                          │
                                          ├─► Hostinger SMTP via nodemailer (email OTP + notifications)   [NOW]
                                          └─► Local uploads volume (RC/vehicle photos, Docker volume)       [NOW]

 Backlog only (paid / external, NOT in current phase): Firebase/SMS OTP, S3/Cloudinary, WhatsApp API,
 FCM push, masked calling, Sentry, Razorpay. See 04-roadmap.md#backlog-paid--external-services
```
Stay a **modular monolith** (one Express app, feature modules). No microservices until there is real scale.

## Backend modules (`khali-gadi-back/src/modules/`)
| Module | Responsibility |
|---|---|
| `auth` | **Email** OTP request/verify, JWT access token (short) + refresh token (httpOnly cookie), logout. OTP delivery behind an `OtpChannel` interface (`email` now, `sms`/`firebase` later) |
| `mail` | nodemailer pooled transport (Hostinger SMTP), templates (en/hi), dev fallback logs to console |
| `users` | Profile, roles, language, block status |
| `vehicles` | CRUD of the owner's vehicles, document upload, verification status |
| `trips` | Post/edit/close down trips, search, public trip page data |
| `enquiries` | Contact reveal log, "did it work?" outcome |
| `reviews` | Ratings after an enquiry (one per enquiry per side) |
| `reports` | User/trip abuse reports |
| `locations` | City list + autocomplete (seeded from a census/places dataset, with lat/lng) |
| `admin` | Verification queue, moderation, metrics (evolves from the current `summary`) |
| `load-requests` | Phase 2: customer route alerts |

## Data model (MongoDB / Mongoose)
> The current `Vehicle` model mixes *vehicle* and *trip*. In Phase 1 it is **split** into `Vehicle` + `Trip`, and `summary` is rebuilt on `Trip`.

```js
User {
  email: String (lowercase, unique, indexed), emailVerifiedAt: Date,      // login identity NOW
  phone: String (E.164, indexed), phoneVerifiedAt: Date|null,           // required in profile; verified later (SMS/Firebase)
  authProviders: [{ type: "email-otp"|"firebase"|"sms-otp", ref }],   // enables migration without new accounts
  name, photoUrl, language: 'hi'|'en'|'mr'|'gu'..., homeCity: ObjectId<Location>,
  roles: ['customer','driver','admin'],
  kyc: { status: 'none'|'pending'|'verified'|'rejected', dlNumberMasked, verifiedAt },
  rating: { avg: Number, count: Number },
  status: 'active'|'blocked', lastLoginAt, createdAt, updatedAt
}

Vehicle {
  owner: ObjectId<User>, number: String (unique, uppercase),
  type: 'mini-truck'|'pickup'|'tempo'|'truck'|'trailer'|'container'|...,
  capacityTons: Number, bodyType: 'open'|'closed'|'container'|'refrigerated',
  photos: [url], rc: { fileUrl, status: 'none'|'pending'|'verified'|'rejected' },
  active: Boolean
}

Location {                      // cities/towns master
  name: { en, hi }, state, district,
  geo: { type: 'Point', coordinates: [lng, lat] }   // 2dsphere index
}

Trip {                          // a down trip offer
  driver: ObjectId<User>, vehicle: ObjectId<Vehicle>,
  from: { location: ObjectId<Location>, name, geo }, to: { ... }, via: [ { ... } ],
  departDate: Date, flexDays: Number (0–3),
  capacity: { mode: 'full'|'part', tons: Number, note },
  price: { amount: Number, negotiable: Boolean },
  notes: String (max 300),
  status: 'open'|'filled'|'cancelled'|'expired',
  stats: { views: Number, enquiries: Number },
  expiresAt: Date                // departDate + flexDays; job/TTL flips status to 'expired'
}
indexes: { 'from.location':1, 'to.location':1, departDate:1, status:1 }, { 'from.geo':'2dsphere' }

Enquiry {
  trip: ObjectId<Trip>, customer: ObjectId<User>, driver: ObjectId<User>,
  channel: 'call'|'whatsapp', createdAt,
  outcome: 'unknown'|'matched'|'not-matched', outcomeAt
}
unique index: { trip, customer }       // one enquiry per customer per trip

Review { enquiry, from: User, to: User, rating: 1–5, text, createdAt }   // unique { enquiry, from }
Report { reporter, targetType: 'user'|'trip', targetId, reason, status: 'open'|'actioned'|'dismissed' }
OtpRequest { channel: "email", target: email, codeHash (HMAC-SHA256), attempts, lastSentAt, expiresAt (TTL index) }  // never store plain OTP
LoadRequest (Phase 2) { customer, from, to, dateFrom, dateTo, vehicleTypes, active }
```

## API (v1) sketch
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/otp/request` | – | `{ email }`. Same response whether or not the account exists. Rate-limited per email + IP |
| POST | `/auth/otp/verify` | – | Returns access token; sets refresh cookie |
| POST | `/auth/refresh`, `/auth/logout` | cookie | |
| GET/PATCH | `/me` | user | Profile, language, roles |
| CRUD | `/vehicles` | driver | Own vehicles only |
| POST | `/vehicles/:id/rc` | driver | Upload → `pending` |
| GET | `/trips/search?from=&to=&date=&flex=&type=` | – | **No phone numbers** in response |
| GET | `/trips/:id` | – | Public trip page (no phone) |
| POST/PATCH | `/trips`, `/trips/:id` | driver | Create/edit/close own trips |
| GET | `/trips/mine` | driver | |
| POST | `/trips/:id/contact` | user | Creates Enquiry, **returns phone + WhatsApp link**; rate-limited (e.g. 20/day) |
| PATCH | `/enquiries/:id/outcome` | user | "Did it work?" |
| POST | `/reviews`, `/reports` | user | |
| GET | `/locations?q=` | – | Autocomplete (en + hi names) |
| GET | `/admin/summary`, `/admin/verifications`, `/admin/reports` | admin | Current `/summary` moves here |

### Search logic (MVP)
`status:'open'` AND `from.location = X` AND `to.location = Y` AND `departDate ∈ [date − flex, date + flex]`,
sorted by verified first, then date proximity, then rating. Phase 2: **corridor search**. Store the route
polyline (or the via-cities) and match pickups within N km of the route, using a 2dsphere `$near` / `$geoWithin`.

## Frontend (`khali-gadi-front`)
- Routes: `/` (search home), `/trips/:id` (public, shareable), `/login`, `/post` (post trip), `/my/trips`, `/my/vehicles`, `/my/enquiries`, `/profile`, `/admin/**` (guarded).
- `core/`: `auth.service` (token in memory, refresh via cookie), `auth.interceptor`, `auth.guard`, `role.guard`, i18n.
- **i18n (built):** own `I18nService` + `t` pipe with `en.ts`/`hi.ts` dictionaries (runtime switch, no extra dependency). Keys checked by `npm run i18n:check`.
- **PWA:** `@angular/pwa` (service worker, manifest, install prompt). Keep the initial bundle small: lazy-load every feature route.
- UI: Material components + Bootstrap grid/utilities (as today); large touch targets, minimal typing, city autocomplete, date chips ("Aaj / Kal / Is hafte": today / tomorrow / this week).
- SEO: SSR was removed on 2026-12-14 (static SPA behind nginx). Re-add SSR/prerender before building SEO route pages. Public trip pages and route landing pages ("Pune to Mumbai khali truck") can be server-rendered later for organic search.

## Email (Hostinger SMTP) notes
- Env: `SMTP_HOST`, `SMTP_PORT` (465), `SMTP_SECURE` (true), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Login verified OK on 2026-12-14.
- `MAIL_TEST_TO` is for a `npm run mail:test` script; `PLATFORM_OWNER_EMAIL` is the admin bootstrap + destination for report/abuse alerts.
- Check the **daily sending limit** of the Hostinger mail plan; OTP volume must stay under it (per-email/IP limits help). Make sure the domain has **SPF, DKIM and DMARC** records (Hostinger panel → Emails → DNS).
- If SMTP is not configured (`NODE_ENV=development`), the OTP is printed to the API log instead, so development never blocks on mail.

## Security (beyond the current stack)
- JWT access token 15 min, refresh 30 days (httpOnly, Secure, SameSite=Strict), rotation + revoke list.
- OTP: 6 digits from `crypto.randomInt`, stored as HMAC-SHA256 (`OTP_HMAC_SECRET`), 10-minute TTL, max 5 attempts, 60 s resend cooldown, max 5 sends/hour per email, per-IP limit, constant-time compare. Previous OTP invalidated on resend.
- Email OTP template: plain text + simple HTML, code in the subject ("123456 is your KhaliGaadi code"), no links (helps deliverability and avoids phishing look-alikes).
- Admin bootstrap: the user whose email equals `PLATFORM_OWNER_EMAIL` gets the `admin` role on first login.
- Phone numbers: only via `/trips/:id/contact` for authenticated users; never in list/search/public responses or logs.
- Uploads (now): stored on a **Docker volume** outside the web root, served only through an authenticated route; type sniffing + size limits (multer). The storage interface allows switching to S3 later.
- Authorization in services: an owner can only modify their own vehicles/trips; admin routes are role-guarded.
- Audit fields on moderation actions. Personal data handled per the DPDP Act (doc 05).

## Testing & ops
- Backend: Vitest/Jest + Supertest + mongodb-memory-server; frontend: component tests for critical flows.
- Separate Atlas databases for dev / prod (`MONGODB_DB_NAME`), never test against prod.
- Logging: structured JSON (pino, free), with email/phone/OTP redaction. Error tracking: logs only for now (Sentry in backlog).
- Deploy: decided later (backlog). Target: any small VM running the existing docker-compose behind HTTPS (Caddy, free Let's Encrypt certs). Hostinger VPS is an option since Hostinger is already used.
