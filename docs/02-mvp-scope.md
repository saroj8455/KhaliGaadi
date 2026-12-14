# 02 — MVP Scope & User Flows

Goal of the MVP: **prove that drivers will post down trips and customers will contact them**, in one corridor.
Everything that does not serve that goal is postponed.

## In scope (MVP)
### Accounts
- **Email + OTP login** (no passwords). OTP is sent from our own Hostinger mailbox. *Phone/SMS OTP is in the backlog.*
- **Phone number is required in the profile** (customers need it to call/WhatsApp) but is **not OTP-verified yet**. Shown with an "unverified" label until phone OTP exists.
- One account can act as **driver/owner** and/or **customer** (role toggle; most people are both at different times).
- Profile: name, photo (optional), preferred language, city.

### Driver / owner
- **Add vehicle:** number (e.g. MH12AB1234), type, capacity, optional photo. RC upload is optional in the MVP and gives a "Verified" badge.
- **Post a down trip:** from city → to city, departure date (+ flexible ±N days), available capacity (full / part, tons or "space"), expected price (fixed / negotiable), optional via-cities, notes.
- Post **again** from previous trips (one tap), because owners repeat routes.
- My trips: edit, mark **filled / cancelled**, auto-expire after departure.
- See **who contacted me** (enquiry list).

### Customer
- **Search** by from city, to city and date (± days); filter by vehicle type and capacity.
- Trip card: route, date, vehicle type, capacity, price, driver name, rating, verified badge.
- **Contact:** "Call" / "WhatsApp" buttons, shown only when logged in. Each reveal is logged as an **Enquiry**.
- **Share** a trip link on WhatsApp (public page shows the trip without the phone number, with a login prompt to contact).
- After a contact: an optional prompt the next day, "Did it work out?", plus rating and review.

### Platform
- Hindi + English UI (i18n from day 1; Marathi/Gujarati next).
- **Mobile-first PWA** (installable, works on low-end Android, small bundle).
- Report a user/trip; admin can hide trips and block users.
- Admin: verification queue (RC/DL), reports, basic metrics (the current Summary dashboard evolves into this).
- Notifications: **email only** (OTP, "someone contacted you", "did it work?"). SMS/WhatsApp/push are in the backlog.

## Out of scope for the MVP (later phases)
| Feature | Why later |
|---|---|
| In-app payments / escrow | Regulatory + complexity; direct cash/UPI between parties works |
| Commission / booking engine | Kills supply adoption early; we are a discovery layer first |
| Live GPS tracking | Not needed to prove matching |
| Route-corridor matching (pickup *along* the route) | Needs geo/routing; city-to-city first |
| Load requests + alerts ("notify me when a trip matches") | Phase 2, the main demand-side retention lever |
| Masked calling (virtual numbers) | Phase 2, once fraud/spam patterns appear |
| In-app chat | Phone/WhatsApp is what users already use |
| Passenger rides | Legal constraints, see doc 05 |
| Native apps | PWA first; wrap Angular with Capacitor when needed |

## Key user flows
### Flow A: driver posts a down trip (target < 30 s)
```
Open app → (email OTP login once; phone number added in profile) → "Khali gaadi post karein" button
→ pick vehicle (saved) → From / To (autocomplete cities) → Date → Capacity (Full / Half / Custom) → Price (optional)
→ Post → Share to WhatsApp groups (pre-filled message with link)
```
### Flow B: customer finds and contacts
```
Home: From / To / Date → Search → list of trip cards (sorted by date nearest, verified first)
→ tap card → "Call" / "WhatsApp" → (email OTP login if needed) → number revealed, Enquiry recorded
→ next day: "Kaam bana?" (Did it work?) Yes/No + rating
```
### Flow C: no results
```
Search with 0 results → "Is route pe abhi koi gaadi nahi" (no vehicle on this route yet)
→ MVP: show nearby dates/cities. Phase 2: "Notify me" creates a LoadRequest alert
```

## Acceptance for MVP launch
- A driver can sign up, add a vehicle and post a trip on a ₹8k Android phone over 3G in under 1 minute.
- A customer can find and contact a matching trip in under 3 taps after search.
- Phone numbers are never present in any public/unauthenticated API response or page.
- Hindi and English fully translated.
