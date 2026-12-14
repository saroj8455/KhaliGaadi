import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { OtpRequest, Session } from '../../models/Auth.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendMail } from '../mail/mail.service.js';
import { templates } from '../mail/templates.js';
import { logger } from '../../utils/logger.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const ACCESS_TTL = '15m';
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE = 'kg_rt';

const hmac = (secret, value) => crypto.createHmac('sha256', secret).update(value).digest('hex');
const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function requestOtp(email) {
  const now = Date.now();
  const existing = await OtpRequest.findOne({ target: email });

  if (existing) {
    const wait = existing.lastSentAt.getTime() + RESEND_COOLDOWN_MS - now;
    if (wait > 0) throw new ApiError(429, `Please wait ${Math.ceil(wait / 1000)} seconds before requesting a new code`, { retryAfterSec: Math.ceil(wait / 1000) }, 'OTP_COOLDOWN');
    const inWindow = existing.windowStart.getTime() > now - 3600_000;
    if (inWindow && existing.sendCount >= MAX_SENDS_PER_HOUR) throw ApiError.tooMany('Too many codes requested. Try again in an hour.');
  }

  const user = await User.findOne({ email }).select('language status').lean();
  // Same response for blocked/unknown users: no account enumeration.
  if (user?.status === 'blocked') return { expiresInSec: OTP_TTL_MS / 1000, resendInSec: RESEND_COOLDOWN_MS / 1000 };

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const windowReset = !existing || existing.windowStart.getTime() <= now - 3600_000;

  await OtpRequest.findOneAndUpdate(
    { target: email },
    {
      $set: {
        codeHash: hmac(env.OTP_HMAC_SECRET, `${email}:${code}`),
        codeExpiresAt: new Date(now + OTP_TTL_MS),
        attempts: 0,
        lastSentAt: new Date(now),
        purgeAt: new Date(now + 3600_000),
        ...(windowReset && { windowStart: new Date(now), sendCount: 1 }),
      },
      ...(!windowReset && { $inc: { sendCount: 1 } }),
    },
    { upsert: true }
  );

  if (!env.isProd) logger.info(`[dev] OTP for ${email}: ${code}`);

  try {
    await sendMail({ to: email, ...templates.otp(user?.language || 'en', code) });
  } catch (err) {
    logger.error('OTP mail failed:', err.message);
    throw new ApiError(502, 'Could not send the email right now. Please try again.');
  }
  return { expiresInSec: OTP_TTL_MS / 1000, resendInSec: RESEND_COOLDOWN_MS / 1000 };
}

export async function verifyOtp(email, code, language) {
  const doc = await OtpRequest.findOne({ target: email });
  if (!doc || doc.codeExpiresAt.getTime() < Date.now()) throw new ApiError(400, 'Code expired. Please request a new one.', undefined, 'OTP_EXPIRED');
  if (doc.attempts >= MAX_ATTEMPTS) throw new ApiError(429, 'Too many wrong attempts. Please request a new code.', undefined, 'OTP_LOCKED');

  if (!safeEqual(doc.codeHash, hmac(env.OTP_HMAC_SECRET, `${email}:${code}`))) {
    doc.attempts += 1;
    await doc.save();
    throw new ApiError(400, `Wrong code. ${MAX_ATTEMPTS - doc.attempts} attempts left.`, undefined, 'OTP_INVALID');
  }
  await doc.deleteOne();

  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ email, emailVerifiedAt: new Date(), language: language || 'en', authProviders: [{ type: 'email-otp', ref: email }] });
  }
  if (user.status === 'blocked') throw ApiError.forbidden('This account is blocked. Contact support.');
  if (env.ownerEmail && email === env.ownerEmail && !user.roles.includes('admin')) user.roles.push('admin');
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

export const signAccessToken = (user) => jwt.sign({ sub: String(user._id), roles: user.roles }, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL });
export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET);

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'strict',
  path: '/api/v1/auth',
  maxAge: REFRESH_TTL_MS,
});

/** Creates a refresh session (cookie) and returns the access token. */
export async function startSession(user, req, res) {
  const token = crypto.randomBytes(48).toString('base64url');
  await Session.create({
    user: user._id,
    tokenHash: hmac(env.JWT_REFRESH_SECRET, token),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  res.cookie(REFRESH_COOKIE, token, cookieOptions());
  return signAccessToken(user);
}

/** Rotates the refresh token. Returns { user, accessToken } or throws 401. */
export async function rotateSession(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw ApiError.unauthorized('No session');
  const session = await Session.findOneAndDelete({ tokenHash: hmac(env.JWT_REFRESH_SECRET, token) });
  if (!session || session.expiresAt.getTime() < Date.now()) {
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
    throw ApiError.unauthorized('Session expired');
  }
  const user = await User.findById(session.user);
  if (!user || user.status === 'blocked') throw ApiError.unauthorized('Session ended');
  const accessToken = await startSession(user, req, res);
  return { user, accessToken };
}

export async function endSession(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) await Session.deleteOne({ tokenHash: hmac(env.JWT_REFRESH_SECRET, token) });
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
}

export const endAllSessions = (userId) => Session.deleteMany({ user: userId });
