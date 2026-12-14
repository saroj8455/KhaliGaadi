# 05 — Trust, Safety & Legal (India)

> Not legal advice. Have a lawyer review this before public launch. Items marked ⚖️ need professional confirmation.

## Passengers vs goods ⚖️
- Under the **Motor Vehicles Act, 1988** and state rules, a **goods carriage** permit does not allow carrying passengers for hire.
  Promoting "travel in a returning truck/tempo" could expose users **and the platform** to liability, and it is unsafe.
- **Never passengers in goods vehicles.** Goods trips stay goods only; copy for them says "saamaan bhejein" (send goods).
- **Owner decision 2026-12-14 (D17): passenger trips are live for passenger vehicles** (hatchback, sedan, SUV/MUV, van/Tempo Traveller):
  - **Taxi** (registration `commercial`, yellow/black plate, AITP/contract-carriage permit): whole car or per seat, price set by the driver.
  - **Private carpool** (registration `private`, white plate): seat sharing only, never "hire the whole car". Price per seat is capped
    server-side at ₹3/km × estimated road km (straight line × 1.3, min ₹50) so it stays cost sharing (fuel + toll), not hire-and-reward. ⚖️
    Several states restrict even cost-sharing carpools in private cars; confirm with a lawyer per launch state.
  - Passenger trips are **only created and listed while the vehicle RC is verified** by an admin. A rejected RC hides open passenger trips.
  - Rider safety tips on every passenger trip; Terms (section 3) and Safety page updated. Permit/insurance documents beyond the RC are not checked yet (backlog).
- Platform rule: one person may accompany their own goods only where state law permits; we neither promise nor advertise this.

## Prohibited goods (Terms + posting UI)
Explosives, firearms, narcotics, alcohol (where restricted), hazardous chemicals without licence, live animals without permits,
stolen goods, cash/valuables beyond limits, and anything needing an e-way bill when the user has none. Show a checkbox on first contact/post: "I will follow the rules".

## E-way bill & GST awareness
Commercial goods above the threshold value (₹50,000 in most states ⚖️) moving between or within states need an **e-way bill**. We are a discovery
platform, but we should **inform users** in the FAQ and trip page that compliance is the shipper's/transporter's responsibility.

## Platform role & intermediary status ⚖️
- Position as an **intermediary / discovery platform** (IT Act 2000, s.79 + IT Rules 2021): we don't transport, price or book.
- Requirements: published Terms, Privacy Policy, a **grievance officer** with contact details, takedown on complaint, and logging for lawful requests.

## Personal data: DPDP Act 2023 ⚖️
- Collect the minimum: email, phone, name, optional photo, vehicle number, RC/DL documents (verified only).
- Explicit consent at signup (with purpose), the right to access, correct and delete the account, and a data retention policy.
- Phone numbers are shared **only** with a logged-in user who taps Contact on a specific trip, and every reveal is logged.
- KYC documents: private storage, restricted admin access, deleted/redacted after verification where possible; store only masked numbers.
- Breach response plan (notify Board/users as required).

## Trust features (by phase)
| Phase | Feature |
|---|---|
| 1 | OTP-verified **email**; phone required but labelled *unverified*; RC verification badge; ratings after contact; report button; admin block; reveal rate limit; new-account limits |
| 2 | Phone OTP (backlog → Firebase/SMS); masked calling (backlog); DL/Aadhaar-based KYC via a licensed provider (no raw Aadhaar storage); fraud signals (many reports, many reveals, duplicate phones) |
| 3 | Optional escrow payments; goods insurance partner; dispute workflow |

## Common fraud patterns to watch
- Fake "advance payment" scams: driver asks for a large advance and disappears. **Show a warning in the UI: "Never pay full advance before loading."**
- Fake loads to harvest driver numbers (spam/marketing).
- Brokers posting as drivers (allowed, but label them: "Agent").
- Stolen vehicle numbers. Mitigated by RC verification and name match.
