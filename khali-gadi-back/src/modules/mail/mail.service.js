import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { maskEmail } from '../../utils/helpers.js';

const transporter = env.mailConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      pool: true,
      maxConnections: 3,
      connectionTimeout: 15000,
    })
  : null;

// Demo/seed accounts use *.local addresses: never send real mail to them.
const isUndeliverable = (to) => /\.local$/i.test(String(to).trim());

/** Sends an email. Throws on failure (use for OTP where the user must know). */
export async function sendMail({ to, subject, text, html }) {
  if (isUndeliverable(to)) {
    logger.info(`[mail:skipped demo address] subject="${subject.replace(/\d{6}/, '******')}"`);
    return;
  }
  if (!transporter) {
    if (env.isProd) throw new Error('SMTP is not configured');
    logger.info(`[mail:dev] to=${maskEmail(to)} subject="${subject}"\n${text}`);
    return;
  }
  await transporter.sendMail({ from: env.SMTP_FROM || env.SMTP_USER, to, subject, text, html });
  logger.info(`mail sent to=${maskEmail(to)} subject="${subject.replace(/\d{6}/, '******')}"`);
}

/** Fire-and-forget for notifications; failures are logged, never thrown. */
export function sendMailSafe(msg) {
  sendMail(msg).catch((err) => logger.error(`mail failed to=${maskEmail(msg.to)}:`, err.message));
}

export const verifyMailTransport = () => (transporter ? transporter.verify() : Promise.resolve(false));
