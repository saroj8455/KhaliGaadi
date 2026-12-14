// In-process background jobs (no external queue needed at this scale).
import { Trip } from '../models/Trip.js';
import { Enquiry, LoadRequest } from '../models/Engagement.js';
import { DAY_MS, dateOnly, todayIST } from '../utils/helpers.js';
import { logger } from '../utils/logger.js';
import { sendMailSafe } from '../modules/mail/mail.service.js';
import { templates } from '../modules/mail/templates.js';
import { routeLabel } from '../modules/trips/trips.service.js';

export async function expireTrips() {
  const r = await Trip.updateMany({ status: 'open', expiresAt: { $lte: new Date() } }, { status: 'expired' });
  if (r.modifiedCount) logger.info(`jobs: expired ${r.modifiedCount} trips`);
}

export async function expireLoadRequests() {
  await LoadRequest.updateMany({ active: true, dateTo: { $lt: dateOnly(todayIST()) } }, { active: false });
}

/** "Did it work out?" mail ~20h after a customer contacted a driver. */
export async function sendFollowups() {
  const now = Date.now();
  const rows = await Enquiry.find({ outcome: 'unknown', followupSentAt: null, createdAt: { $lt: new Date(now - 20 * 3600_000), $gt: new Date(now - 7 * DAY_MS) } })
    .limit(50)
    .populate('customer', 'email language status')
    .populate('trip', 'from to');
  for (const e of rows) {
    if (e.customer?.status === 'active' && e.trip) {
      const lang = e.customer.language;
      sendMailSafe({ to: e.customer.email, ...templates.followup(lang, { route: routeLabel(e.trip, lang) }) });
    }
    e.followupSentAt = new Date();
    await e.save();
  }
}

export function startJobs() {
  const run = async () => {
    for (const job of [expireTrips, expireLoadRequests, sendFollowups]) {
      try {
        await job();
      } catch (err) {
        logger.error(`job ${job.name} failed:`, err.message);
      }
    }
  };
  run();
  return setInterval(run, 30 * 60 * 1000).unref();
}
