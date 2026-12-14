import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { PHOTO_SLOTS, kindOf, modelName } from '../../models/Vehicle.js';
import { Trip } from '../../models/Trip.js';
import { MODELS_BY_ID } from './models.data.js';

export const PHOTO_DIR = path.join(env.UPLOAD_DIR, 'vehicles');
/** Public URL path (relative to the API base) of an approved photo. */
export const photoUrl = (file) => `/media/vehicles/${file}`;
export const thumbName = (file) => file.replace(/\.webp$/, '-sm.webp');
/** Accepts only names we generate, so the media route can never be used for path tricks. */
export const PHOTO_FILE_RE = new RegExp(`^[a-f0-9]{24}-(${PHOTO_SLOTS.join('|')})-[a-f0-9]{12}(-sm)?\\.webp$`);

/** Sets make/model from a catalogue id, or from text the owner typed. */
export function applyModel(v, { modelId, modelName: typed }) {
  if (modelId) {
    const m = MODELS_BY_ID.get(modelId);
    if (!m) throw ApiError.badRequest('Unknown vehicle model', [{ field: 'modelId', message: 'Pick a model from the list or type your own' }]);
    Object.assign(v, { modelId: m.id, make: m.make, model: m.model });
  } else if (typed !== undefined) {
    Object.assign(v, { modelId: null, make: '', model: typed.trim() });
  }
}

/**
 * Goods vehicles need a capacity in tons; passenger vehicles need seats. Clears the field that does not apply
 * so a vehicle never carries both. Goods vehicles are always "commercial" (registration only matters for passengers).
 */
export function checkKindFields(v) {
  if (kindOf(v.type) === 'passenger') {
    if (!v.seats) throw ApiError.badRequest('Enter the number of passenger seats', [{ field: 'seats', message: 'Seats (without the driver) are required' }]);
    v.capacityTons = undefined;
    v.bodyType = 'closed';
  } else {
    if (!v.capacityTons) throw ApiError.badRequest('Enter the load capacity in tons', [{ field: 'capacityTons', message: 'Capacity is required' }]);
    v.seats = undefined;
    v.registration = 'commercial';
  }
}

const approvedPhotos = (v) =>
  PHOTO_SLOTS.map((slot) => v.photos?.find((p) => p.slot === slot && p.status === 'approved'))
    .filter(Boolean)
    .map((p) => ({ slot: p.slot, file: p.file }));

/** Vehicle fields copied onto trips (trips are read far more often than vehicles change). */
export const vehicleTripFields = (v) => ({
  kind: kindOf(v.type),
  vehicleType: v.type,
  vehicleRegistration: v.registration || 'commercial',
  vehicleNumber: v.number,
  vehicleVerified: v.rc?.status === 'verified',
  vehicleModel: modelName(v),
  vehiclePhotos: approvedPhotos(v),
});

/** Refreshes the copy on the vehicle's open trips (closed trips keep their history). */
export const syncTrips = (v) => Trip.updateMany({ vehicle: v._id, status: 'open' }, vehicleTripFields(v));

/**
 * Re-encodes an uploaded image: auto-rotates, caps at 1600 px, WebP, and drops all metadata
 * (EXIF incl. GPS location). Also writes a 480×360 thumbnail. Returns the new file name.
 */
export async function storePhoto(vehicleId, slot, buffer) {
  let img;
  try {
    img = sharp(buffer, { failOn: 'error', limitInputPixels: 60_000_000 }).rotate();
    const meta = await img.metadata();
    if (!meta.width || meta.width < 320 || meta.height < 240) throw ApiError.badRequest('Photo is too small. Use at least 320×240 pixels.');
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.badRequest('This file is not a readable photo. Use JPG, PNG or WEBP.');
  }
  await fs.mkdir(PHOTO_DIR, { recursive: true });
  const file = `${vehicleId}-${slot}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const full = await img.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  const thumb = await img.clone().resize({ width: 480, height: 360, fit: 'cover', position: 'attention' }).webp({ quality: 72 }).toBuffer();
  await fs.writeFile(path.join(PHOTO_DIR, file), full, { mode: 0o640 });
  await fs.writeFile(path.join(PHOTO_DIR, thumbName(file)), thumb, { mode: 0o640 });
  return file;
}

export async function removePhotoFiles(file) {
  if (!file || !PHOTO_FILE_RE.test(file)) return;
  await Promise.all([fs.rm(path.join(PHOTO_DIR, file), { force: true }), fs.rm(path.join(PHOTO_DIR, thumbName(file)), { force: true })]);
}

export const photoDto = (p) => ({ slot: p.slot, status: p.status, note: p.note || '', uploadedAt: p.uploadedAt });
