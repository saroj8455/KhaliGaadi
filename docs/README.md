# KhaliGaadi — Product & Engineering Docs

> **KhaliGaadi** (खाली गाड़ी, "empty vehicle"): a platform where vehicles heading back empty (the *down trip*)
> list their return route, and customers on that route can contact them directly to move goods cheaper.

| # | Doc | Read when |
|---|---|---|
| 01 | [Product vision](01-product-vision.md) | What we build, for whom, why it wins, brand |
| 02 | [MVP scope & user flows](02-mvp-scope.md) | What is in / out of the first release |
| 03 | [Architecture & data model](03-architecture.md) | Before writing backend/frontend code |
| 04 | [Roadmap & task plan](04-roadmap.md) | Picking the next task |
| 05 | [Trust, safety & legal](05-trust-safety-legal.md) | Anything touching users, phone numbers, KYC, passengers |
| 06 | [Business model & go-to-market](06-business-gtm.md) | Pricing, launch city, growth |
| 07 | [Decisions & open questions](07-decisions-open-questions.md) | Before changing direction; things awaiting the owner |

**Guardrail (2026-12-14):** no paid or third-party SaaS in the current phase. Only free, self-hosted libraries + existing Atlas + Hostinger SMTP. Everything else is in the [backlog](04-roadmap.md#backlog-paid--external-services).

Status and progress live in [`../memory.md`](../memory.md). Code conventions live in [`../AGENT.md`](../AGENT.md).

## The recommendation in one screen
1. **Goods first, not passengers.** Carrying passengers in goods vehicles is illegal in India; start with goods (tempo, pickup, mini-truck, truck). See doc 05.
2. **Drivers post down trips → customers search route + date → contact directly** (call / WhatsApp). No booking engine, payments or commission in the MVP. Be the *discovery layer* first.
3. **Email-OTP login now** (own Hostinger SMTP, free), with phone/SMS OTP later. **Hindi + English, mobile-first PWA**, WhatsApp-shareable trip links. Drivers live on WhatsApp and phones, not on email or laptops.
4. **Show phone numbers only to logged-in, verified users**, rate-limit "reveal", and add ratings and reports early. Trust decides whether a marketplace survives.
5. **Launch in one busy corridor** (e.g. Mumbai ⇄ Pune ⇄ Nashik, or the user's home region), get supply (drivers) first, then demand.
6. **Free at launch.** Make money later from featured listings, fleet subscriptions, and optional per-lead charges.
