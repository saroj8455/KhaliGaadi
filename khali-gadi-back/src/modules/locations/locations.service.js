import { Location } from '../../models/Location.js';
import { CITIES } from './cities.data.js';
import { logger } from '../../utils/logger.js';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Upserts the city master list (idempotent; runs on every start). */
export async function ensureLocationsSeeded() {
  const ops = CITIES.map(([en, hi, state, lat, lng, popularity]) => ({
    updateOne: {
      filter: { slug: slugify(`${en}-${state}`) },
      update: { $set: { name: { en, hi }, state, geo: { type: 'Point', coordinates: [lng, lat] }, popularity } },
      upsert: true,
    },
  }));
  const res = await Location.bulkWrite(ops, { ordered: false });
  if (res.upsertedCount) logger.info(`Seeded ${res.upsertedCount} locations`);
}
