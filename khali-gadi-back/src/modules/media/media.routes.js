import path from 'node:path';
import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { Vehicle } from '../../models/Vehicle.js';
import { PHOTO_DIR, PHOTO_FILE_RE } from '../vehicles/vehicles.service.js';

const router = Router();

// Public vehicle photos: only files we generated, only when approved by admin and the vehicle is active.
router.get('/vehicles/:file', asyncHandler(async (req, res) => {
  const file = String(req.params.file);
  if (!PHOTO_FILE_RE.test(file)) throw ApiError.notFound('Photo not found');
  const original = file.replace(/-sm\.webp$/, '.webp');
  const ok = await Vehicle.exists({ active: true, photos: { $elemMatch: { file: original, status: 'approved' } } });
  if (!ok) throw ApiError.notFound('Photo not found');
  // File names are unique per upload, so a long cache is safe; a short one limits how long a removed photo lingers.
  res.set('Cache-Control', 'public, max-age=86400');
  res.type('image/webp').sendFile(path.join(PHOTO_DIR, file));
}));

export default router;
