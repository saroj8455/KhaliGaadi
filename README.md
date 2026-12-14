# KhaliGaadi

Find empty return-trip vehicles ("khali gaadi") heading your way and send goods cheaper. Drivers post their up/down trips; customers search by route and date and contact the driver directly. Goods only, Hindi + English, mobile-first PWA.

## Stack
- **Backend** (`khali-gadi-back/`): Node.js, Express, Mongoose (MongoDB Atlas), zod, helmet/rate-limit/mongo-sanitize, email OTP over SMTP, JWT + rotating refresh cookie.
- **Frontend** (`khali-gadi-front/`): Angular 17 standalone, Angular Material, Bootstrap grid/utilities, Inter font, en/hi i18n, service worker.
- **Run**: Docker Compose (backend + nginx frontend).

## Quick start
```bash
cp .env.example .env        # fill in MONGODB_URI, SMTP_*, JWT/OTP secrets
docker compose up -d --build
# open http://localhost:4200
docker compose exec backend node scripts/seed.js   # optional demo data
```

## Docs
- Product, scope, architecture, roadmap, legal: [`docs/`](docs/README.md)
- Developer guide / file map: [`AGENT.md`](AGENT.md)
- Current state and next tasks: [`memory.md`](memory.md)

## License
[MIT](LICENSE). The code is open source; the KhaliGaadi name and logo are the project brand.
