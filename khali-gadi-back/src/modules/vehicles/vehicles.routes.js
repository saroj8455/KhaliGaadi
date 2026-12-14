import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { idParams } from '../../utils/helpers.js';
import { Vehicle, VEHICLE_TYPES, BODY_TYPES } from '../../models/Vehicle.js';
import { Trip } from '../../models/Trip.js';

const router = Router();
const RC_DIR = path.join(env.UPLOAD_DIR, 'rc');
const MAX_VEHICLES = 25;

// Indian registration: MH12AB1234 / DL1C1234 / BH series 22BH1234AA
const PLATE = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/;
const plate = z.string().transform((s) => s.toUpperCase().replace(/[\s-]/g, '')).refine((s) => PLATE.test(s), 'Enter a valid vehicle number, e.g. MH12AB1234');

const vehicleBody = z.object({
  number: plate,
  type: z.enum(VEHICLE_TYPES),
  capacityTons: z.coerce.number().min(0.1).max(100),
  bodyType: z.enum(BODY_TYPES).default('open'),
});

export const toVehicleDto = (v) => ({
  id: v._id,
  number: v.number,
  type: v.type,
  capacityTons: v.capacityTons,
  bodyType: v.bodyType,
  rc: { status: v.rc?.status || 'none', note: v.rc?.note || '', hasFile: Boolean(v.rc?.file) },
  active: v.active,
  createdAt: v.createdAt,
});

const ownVehicle = async (id, userId) => {
  const v = await Vehicle.findOne({ _id: id, owner: userId, active: true });
  if (!v) throw ApiError.notFound('Vehicle not found');
  return v;
};

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const rows = await Vehicle.find({ owner: req.user._id, active: true }).sort({ createdAt: -1 });
  res.json({ success: true, data: rows.map(toVehicleDto) });
}));

router.post('/', validate({ body: vehicleBody }), asyncHandler(async (req, res) => {
  if ((await Vehicle.countDocuments({ owner: req.user._id, active: true })) >= MAX_VEHICLES) throw ApiError.badRequest(`You can add up to ${MAX_VEHICLES} vehicles`);
  const existing = await Vehicle.findOne({ number: req.validated.body.number });
  if (existing) {
    if (String(existing.owner) === String(req.user._id) && !existing.active) {
      Object.assign(existing, req.validated.body, { active: true });
      await existing.save();
      return res.status(201).json({ success: true, data: toVehicleDto(existing) });
    }
    throw ApiError.conflict('This vehicle number is already registered. If it is yours, please report it from Help.', 'VEHICLE_EXISTS');
  }
  const v = await Vehicle.create({ ...req.validated.body, owner: req.user._id });
  res.status(201).json({ success: true, data: toVehicleDto(v) });
}));

router.patch('/:id', validate({ params: idParams, body: vehicleBody.partial() }), asyncHandler(async (req, res) => {
  const v = await ownVehicle(req.validated.params.id, req.user._id);
  const body = req.validated.body;
  if (body.number && body.number !== v.number) {
    if (await Vehicle.exists({ number: body.number })) throw ApiError.conflict('This vehicle number is already registered', 'VEHICLE_EXISTS');
    // A new number invalidates the RC verification.
    v.rc = { file: null, mime: null, status: 'none', note: '' };
  }
  Object.assign(v, body);
  await v.save();
  await Trip.updateMany({ vehicle: v._id, status: 'open' }, { vehicleType: v.type, vehicleNumber: v.number, vehicleVerified: v.rc.status === 'verified' });
  res.json({ success: true, data: toVehicleDto(v) });
}));

router.delete('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  const v = await ownVehicle(req.validated.params.id, req.user._id);
  if (await Trip.exists({ vehicle: v._id, status: 'open' })) throw ApiError.conflict('Close or cancel the open trips of this vehicle first', 'VEHICLE_HAS_TRIPS');
  v.active = false; // soft delete: past trips keep their reference
  await v.save();
  res.json({ success: true });
}));

// ---- RC document upload (stored privately on the uploads volume) ----
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

const sniff = (buf) => {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (buf.subarray(0, 5).toString() === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
};

router.post('/:id/rc', validate({ params: idParams }), upload.single('file'), asyncHandler(async (req, res) => {
  const v = await ownVehicle(req.validated.params.id, req.user._id);
  if (!req.file) throw ApiError.badRequest('Attach the RC photo or PDF (max 5 MB)');
  const kind = sniff(req.file.buffer);
  if (!kind) throw ApiError.badRequest('Only JPG, PNG, WEBP or PDF files are allowed');
  if (v.rc.status === 'verified') throw ApiError.conflict('This vehicle is already verified');

  await fs.mkdir(RC_DIR, { recursive: true });
  const fileName = `${v._id}-${Date.now()}.${kind.ext}`;
  await fs.writeFile(path.join(RC_DIR, fileName), req.file.buffer, { mode: 0o600 });
  if (v.rc.file) await fs.rm(path.join(RC_DIR, path.basename(v.rc.file)), { force: true });

  v.rc = { file: fileName, mime: kind.mime, status: 'pending', note: '', submittedAt: new Date() };
  await v.save();
  res.json({ success: true, data: toVehicleDto(v) });
}));

// Owner or admin can view the document.
router.get('/:id/rc', validate({ params: idParams }), asyncHandler(async (req, res) => {
  const v = await Vehicle.findById(req.validated.params.id);
  if (!v?.rc?.file) throw ApiError.notFound('No document');
  const isOwner = String(v.owner) === String(req.user._id);
  if (!isOwner && !req.user.roles.includes('admin')) throw ApiError.forbidden();
  res.set('Cache-Control', 'private, no-store');
  res.type(v.rc.mime).sendFile(path.join(RC_DIR, path.basename(v.rc.file)));
}));

export default router;
