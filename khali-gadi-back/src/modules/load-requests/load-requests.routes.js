import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { DAY_MS, dateOnly, dateStr, idParams, objectId, toDateStr, todayIST } from '../../utils/helpers.js';
import { LoadRequest } from '../../models/Engagement.js';
import { Location } from '../../models/Location.js';
import { VEHICLE_TYPES } from '../../models/Vehicle.js';
import { toPlace } from '../../models/Place.js';

const router = Router();
router.use(requireAuth);
const MAX_ACTIVE = 10;

const dto = (r) => ({
  id: r._id,
  from: { id: r.from.location, name: r.from.name, nameHi: r.from.nameHi },
  to: { id: r.to.location, name: r.to.name, nameHi: r.to.nameHi },
  dateFrom: toDateStr(r.dateFrom),
  dateTo: toDateStr(r.dateTo),
  vehicleTypes: r.vehicleTypes,
  active: r.active,
  notifiedCount: r.notifiedCount,
  createdAt: r.createdAt,
});

router.get('/', asyncHandler(async (req, res) => {
  const rows = await LoadRequest.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, data: rows.map(dto) });
}));

router.post('/', validate({ body: z.object({ fromId: objectId, toId: objectId, dateFrom: dateStr, dateTo: dateStr, vehicleTypes: z.array(z.enum(VEHICLE_TYPES)).max(6).default([]) }) }),
  asyncHandler(async (req, res) => {
    const b = req.validated.body;
    if (b.fromId === b.toId) throw ApiError.badRequest('From and To must be different');
    if (b.dateTo < b.dateFrom) throw ApiError.badRequest('End date must be after start date');
    if (b.dateTo < todayIST()) throw ApiError.badRequest('Dates cannot be in the past');
    if ((dateOnly(b.dateTo) - dateOnly(b.dateFrom)) / DAY_MS > 60) throw ApiError.badRequest('Choose a range of up to 60 days');
    if ((await LoadRequest.countDocuments({ customer: req.user._id, active: true })) >= MAX_ACTIVE) throw ApiError.badRequest(`You can have up to ${MAX_ACTIVE} active alerts`);
    const [from, to] = await Promise.all([Location.findById(b.fromId).lean(), Location.findById(b.toId).lean()]);
    if (!from || !to) throw ApiError.badRequest('Unknown city');
    const r = await LoadRequest.create({ customer: req.user._id, from: toPlace(from), to: toPlace(to), dateFrom: dateOnly(b.dateFrom), dateTo: dateOnly(b.dateTo), vehicleTypes: b.vehicleTypes });
    res.status(201).json({ success: true, data: dto(r) });
  }));

router.patch('/:id', validate({ params: idParams, body: z.object({ active: z.boolean() }) }), asyncHandler(async (req, res) => {
  const r = await LoadRequest.findOneAndUpdate({ _id: req.validated.params.id, customer: req.user._id }, { active: req.validated.body.active }, { new: true });
  if (!r) throw ApiError.notFound('Alert not found');
  res.json({ success: true, data: dto(r) });
}));

router.delete('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  const r = await LoadRequest.findOneAndDelete({ _id: req.validated.params.id, customer: req.user._id });
  if (!r) throw ApiError.notFound('Alert not found');
  res.json({ success: true });
}));

export default router;
