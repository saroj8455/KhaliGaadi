import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex, idParams } from '../../utils/helpers.js';
import { Location } from '../../models/Location.js';

const router = Router();

export const toLocationDto = (l) => ({ id: l._id, name: l.name.en, nameHi: l.name.hi, state: l.state });

router.get('/', validate({ query: z.object({ q: z.string().trim().max(40).default(''), limit: z.coerce.number().int().min(1).max(20).default(8) }) }),
  asyncHandler(async (req, res) => {
    const { q, limit } = req.validated.query;
    const filter = q ? { $or: [{ 'name.en': new RegExp(`^${escapeRegex(q)}`, 'i') }, { 'name.hi': new RegExp(`^${escapeRegex(q)}`) }, { state: new RegExp(`^${escapeRegex(q)}`, 'i') }] } : {};
    const rows = await Location.find(filter).sort({ popularity: -1, 'name.en': 1 }).limit(limit).lean();
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ success: true, data: rows.map(toLocationDto) });
  }));

router.get('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  const l = await Location.findById(req.validated.params.id).lean();
  if (!l) throw ApiError.notFound('City not found');
  res.json({ success: true, data: toLocationDto(l) });
}));

export default router;
