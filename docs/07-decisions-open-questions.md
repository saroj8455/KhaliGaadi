# 07 — Decisions & Open Questions

## Decisions (proposed by Claude, 2026-12-14. Owner to confirm ✔ or change)
| # | Decision | Status |
|---|---|---|
| D1 | Brand **KhaliGaadi** (Latin + खाली गाड़ी); code folders keep `khali-gadi-*` | **Accepted & built** (logo, navy/saffron theme, Inter) |
| D2 | ~~Goods only in MVP~~ → superseded by D17 (goods + passenger trips; never passengers in goods vehicles) | Superseded 2026-12-14 |
| D3 | Discovery + direct contact; no payments/commission in MVP | Proposed |
| D4 | **Email OTP** auth via own Hostinger SMTP now; phone/Firebase OTP later (backlog). Phone stored in profile, unverified | **Accepted (owner, 2026-12-14)** |
| D10 | **No paid or third-party SaaS in the current phase.** Free OSS libs + existing Atlas + Hostinger only; others go to the backlog (04-roadmap) | **Accepted (owner, 2026-12-14)** |
| D11 | Uploads on a local Docker volume `uploads` (S3 later) | **Built 2026-12-14** |
| D12 | Own lightweight i18n (`I18nService` + `t` pipe) instead of Transloco | Built 2026-12-14 |
| D13 | SSR removed: nginx serves a static SPA + service worker (simpler auth/caching). Re-add for SEO pages later | Built 2026-12-14 |
| D14 | Roles simplified to `user` + `admin`: everyone can both post trips and contact drivers; admin = `PLATFORM_OWNER_EMAIL` | Built 2026-12-14 |
| D16 | Vehicle models: catalogue + free text (passenger models added by D17). Catalogue + free text. Photo tour = real owner photos, reviewed by admin before public; no AI-generated images; no internet images (copyright) | **Accepted (owner, 2026-12-14)** |
| D17 | **Passenger trips: taxis + private carpool** (owner choice). Types hatchback/sedan/suv/van; vehicles have `seats` + `registration` (commercial/private); trips have `kind`, `capacity.seats`, `price.per`. Passenger trips need an RC-verified vehicle. Private cars: seat sharing only, per-seat cap ₹3/km × road km estimate (`GET /trips/fare-cap`), not negotiable. Load alerts stay goods only. Never passengers in goods vehicles | **Accepted (owner, 2026-12-14)** |
| D15 | Nearby search radius 50 km; trips can be posted up to 60 days ahead; max 20 open trips, 25 vehicles, 20 new contacts/day, 10 active alerts per user | Built 2026-12-14 (tunable in code) |
| D5 | Mobile-first **PWA** with the existing Angular app; native via Capacitor later | Proposed |
| D6 | Hindi + English at launch (Transloco i18n) | Proposed |
| D7 | Split current `Vehicle` model into `Vehicle` + `Trip`; summary moves to admin | Proposed |
| D8 | Modular monolith on the current stack (Express/Mongoose/Atlas/Angular/Docker) | Accepted (already built) |
| D9 | Atlas region Mumbai (ap-south-1) for prod | Proposed |

## Open questions for the owner
1. **Launch corridor / city:** which region do you know best (language, contacts)?
2. ~~OTP provider~~ → **Resolved:** email OTP via Hostinger now; Firebase later (D4).
3. **Vehicle scope:** small vehicles only (tempo/pickup/mini-truck) at launch, or all trucks too? Recommendation: small + medium first.
4. **Brokers/agents:** allow them to post trips (labelled "Agent") or drivers/owners only?
5. **Brand checks:** buy the domain (khaligaadi.in / .com) and run a trademark search before public launch.
6. ~~Contact method~~ → real number reveal + limits (masked calling is paid → backlog, D10).
7. **Company/legal entity** for Terms, payments (Razorpay needs a business) and the grievance officer.
8. Is the existing **Electron** folder context relevant (desktop app for fleet dispatchers?) or web/PWA only?
