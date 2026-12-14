import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth, optionalAuth, requireCompleteProfile } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { idParams, objectId, dateStr } from '../../utils/helpers.js';
import { Trip, TRIP_STATUSES } from '../../models/Trip.js';
import { VEHICLE_TYPES, VEHICLE_KINDS } from '../../models/Vehicle.js';
import { createTrip, updateTrip, searchTrips, latestTrips, contactDriver, toTripDto, fareCap } from './trips.service.js';

const router = Router();

const tripBase = z.object({
    vehicleId: objectId,
    fromId: objectId,
    toId: objectId,
    viaIds: z.array(objectId).max(5).default([]),
    departDate: dateStr,
    flexDays: z.coerce.number().int().min(0).max(3).default(0),
    capacityMode: z.enum(['full', 'part']).default('full'),
    capacityTons: z.coerce.number().min(0.1).max(100).optional(), // goods, part load
    seats: z.coerce.number().int().min(1).max(40).optional(), // passenger, seat sharing
    priceAmount: z.coerce.number().min(0).max(10000000).nullable().optional(),
    pricePer: z.enum(['trip', 'seat']).optional(),
    negotiable: z.boolean().default(true),
    notes: z.string().trim().max(300).default(''),
});
// PATCH schema has no defaults (zod 4 would otherwise fill missing fields with defaults).
const tripPatch = z.object({
  vehicleId: objectId.optional(),
  fromId: objectId.optional(),
  toId: objectId.optional(),
  viaIds: z.array(objectId).max(5).optional(),
  departDate: dateStr.optional(),
  flexDays: z.coerce.number().int().min(0).max(3).optional(),
  capacityMode: z.enum(['full', 'part']).optional(),
  capacityTons: z.coerce.number().min(0.1).max(100).optional(),
  seats: z.coerce.number().int().min(1).max(40).optional(),
  priceAmount: z.coerce.number().min(0).max(10000000).nullable().optional(),
  pricePer: z.enum(['trip', 'seat']).optional(),
  negotiable: z.boolean().optional(),
  notes: z.string().trim().max(300).optional(),
});
// Capacity rules depend on the vehicle (tons for goods, seats for passengers): checked in trips.service.
const tripBody = tripBase;

const searchQuery = z
  .object({
    from: objectId.optional(),
    to: objectId.optional(),
    date: dateStr.optional(),
    flex: z.coerce.number().int().min(0).max(7).default(2),
    kind: z.enum(VEHICLE_KINDS).optional(),
    type: z.enum(VEHICLE_TYPES).optional(),
    seats: z.coerce.number().int().min(1).max(40).optional(),
    nearby: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    page: z.coerce.number().int().min(1).max(50).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((q) => q.from || q.to, { message: 'Choose a From or To city', path: ['from'] });

const loadTrip = async (id) => {
  const trip = await Trip.findById(id).populate('driver', 'name rating createdAt phoneVerifiedAt status phone email language');
  if (!trip) throw ApiError.notFound('Trip not found');
  return trip;
};
const ownTrip = async (id, user) => {
  const trip = await Trip.findOne({ _id: id, driver: user._id });
  if (!trip) throw ApiError.notFound('Trip not found');
  return trip;
};

router.get('/search', optionalAuth, validate({ query: searchQuery }), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await searchTrips(req.validated.query, req.user) });
}));

router.get('/latest', optionalAuth, validate({ query: z.object({ limit: z.coerce.number().int().min(1).max(24).default(6), kind: z.enum(VEHICLE_KINDS).optional() }) }), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await latestTrips(req.validated.query.limit, req.user, req.validated.query.kind) });
}));

// Private-car cost-sharing cap for a route (used live by the post-trip form).
const fareCapQuery = z.object({
  from: objectId,
  to: objectId,
  via: z.string().optional().transform((s) => (s ? s.split(',').filter(Boolean) : [])).pipe(z.array(objectId).max(5)),
});
router.get('/fare-cap', validate({ query: fareCapQuery }), asyncHandler(async (req, res) => {
  const { from, to, via } = req.validated.query;
  res.json({ success: true, data: await fareCap(from, to, via) });
}));

router.get('/mine', requireAuth, validate({ query: z.object({ status: z.enum(TRIP_STATUSES).optional() }) }), asyncHandler(async (req, res) => {
  const filter = { driver: req.user._id, ...(req.validated.query.status && { status: req.validated.query.status }) };
  const rows = await Trip.find(filter).sort({ departDate: -1 }).limit(100).lean();
  res.json({ success: true, data: rows.map((t) => toTripDto(t, req.user)) });
}));

router.post('/', requireAuth, requireCompleteProfile, validate({ body: tripBody }), asyncHandler(async (req, res) => {
  const trip = await createTrip(req.user, req.validated.body);
  res.status(201).json({ success: true, data: toTripDto(trip, req.user) });
}));

router.get('/:id', optionalAuth, validate({ params: idParams }), asyncHandler(async (req, res) => {
  const trip = await loadTrip(req.validated.params.id);
  const dto = toTripDto(trip.toObject(), req.user);
  if ((trip.hidden || trip.driver?.status !== 'active') && !dto.isOwner && !req.user?.roles?.includes('admin')) throw ApiError.notFound('Trip not found');
  if (!dto.isOwner) Trip.updateOne({ _id: trip._id }, { $inc: { 'stats.views': 1 } }).catch(() => {});
  res.json({ success: true, data: dto });
}));

router.patch('/:id', requireAuth, validate({ params: idParams, body: tripPatch }), asyncHandler(async (req, res) => {
  const trip = await updateTrip(req.user, await ownTrip(req.validated.params.id, req.user), req.validated.body);
  res.json({ success: true, data: toTripDto(trip, req.user) });
}));

router.patch('/:id/status', requireAuth, validate({ params: idParams, body: z.object({ status: z.enum(['open', 'filled', 'cancelled']) }) }), asyncHandler(async (req, res) => {
  const trip = await ownTrip(req.validated.params.id, req.user);
  const { status } = req.validated.body;
  if (status === 'open' && (trip.status === 'expired' || trip.expiresAt < new Date())) throw ApiError.conflict('This trip has expired. Repost it with a new date.');
  trip.status = status;
  await trip.save();
  res.json({ success: true, data: toTripDto(trip, req.user) });
}));

router.post('/:id/repost', requireAuth, requireCompleteProfile, validate({ params: idParams, body: z.object({ departDate: dateStr }) }), asyncHandler(async (req, res) => {
  const old = await ownTrip(req.validated.params.id, req.user);
  const trip = await createTrip(req.user, {
    vehicleId: old.vehicle,
    fromId: old.from.location,
    toId: old.to.location,
    viaIds: old.via.map((p) => p.location),
    departDate: req.validated.body.departDate,
    flexDays: old.flexDays,
    capacityMode: old.capacity.mode,
    capacityTons: old.capacity.tons,
    seats: old.capacity.seats,
    priceAmount: old.price.amount,
    pricePer: old.price.per,
    negotiable: old.price.negotiable,
    notes: old.notes,
  });
  res.status(201).json({ success: true, data: toTripDto(trip, req.user) });
}));

router.post('/:id/contact', requireAuth, requireCompleteProfile, validate({ params: idParams, body: z.object({ channel: z.enum(['call', 'whatsapp']).default('call') }) }), asyncHandler(async (req, res) => {
  const trip = await loadTrip(req.validated.params.id);
  res.json({ success: true, data: await contactDriver(trip, req.user, req.validated.body.channel) });
}));

export default router;
