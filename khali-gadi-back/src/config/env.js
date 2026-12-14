// Loads and validates environment variables.
// The single source of truth is the ROOT .env (WayBack/.env), not a file inside this folder.
// In Docker, docker-compose injects the same file via `env_file`, so no file is read there.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
const backendRoot = path.resolve(__dirname, '../..');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath, quiet: true });
}

const emptyToUndef = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const opt = (schema) => z.preprocess(emptyToUndef, schema.optional());
const bool = (def) => z.preprocess(emptyToUndef, z.enum(['true', 'false']).default(def)).transform((v) => v === 'true');
const secret = (name) => z.string({ error: `${name} is required (see .env.example)` }).min(32, `${name} must be at least 32 characters`);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  APP_URL: z.string().default('http://localhost:4200'),
  MONGODB_URI: z
    .string({ error: 'MONGODB_URI is required (set it in the root .env)' })
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must be a mongodb:// or mongodb+srv:// URI'),
  MONGODB_DB_NAME: z.string().min(1).default('khali_gadi'),
  CORS_ORIGINS: z.string().default('http://localhost:4200'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  // Mail (own SMTP, e.g. Hostinger). If not set, mails are logged (dev only).
  SMTP_HOST: opt(z.string()),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: bool('true'),
  SMTP_USER: opt(z.string()),
  SMTP_PASS: opt(z.string()),
  SMTP_FROM: opt(z.string()),
  PLATFORM_OWNER_EMAIL: opt(z.string().email()),
  SUPPORT_EMAIL: opt(z.string().email()),
  MAIL_TEST_TO: opt(z.string().email()),

  // Auth
  JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: secret('JWT_REFRESH_SECRET'),
  OTP_HMAC_SECRET: secret('OTP_HMAC_SECRET'),
  COOKIE_SECURE: bool('false'), // true when served over HTTPS

  UPLOAD_DIR: z.string().default(path.join(backendRoot, 'uploads')),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const d = parsed.data;
export const env = {
  ...d,
  isProd: d.NODE_ENV === 'production',
  corsOrigins: d.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
  appUrl: d.APP_URL.replace(/\/$/, ''),
  mailConfigured: Boolean(d.SMTP_HOST && d.SMTP_USER && d.SMTP_PASS),
  ownerEmail: d.PLATFORM_OWNER_EMAIL?.toLowerCase(),
  supportEmail: d.SUPPORT_EMAIL || d.SMTP_USER,
};
