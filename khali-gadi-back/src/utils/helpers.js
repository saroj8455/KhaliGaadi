import mongoose from 'mongoose';
import { z } from 'zod';

export const DAY_MS = 24 * 60 * 60 * 1000;

/** 'YYYY-MM-DD' for "today" in India. */
export const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** 'YYYY-MM-DD' → Date at 00:00 UTC (dates are stored as UTC midnight of the calendar day). */
export const dateOnly = (s) => new Date(`${s}T00:00:00.000Z`);
export const toDateStr = (d) => new Date(d).toISOString().slice(0, 10);

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
export const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const idParams = z.object({ id: objectId });

/** Indian mobile → +91XXXXXXXXXX, or null if invalid. */
export function normalizeIndianPhone(input) {
  const digits = String(input || '').replace(/[^\d]/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

/** MH12AB1234 → MH12 •• 1234 (public display). */
export const maskPlate = (n = '') => (n.length > 6 ? `${n.slice(0, 4)} •• ${n.slice(-4)}` : n);

export const maskEmail = (e = '') => e.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => `${a}${'*'.repeat(Math.min(b.length, 5))}${c}`);
