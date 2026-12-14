import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth, requireAdmin } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { DAY_MS, escapeRegex, idParams, toDateStr } from '../../utils/helpers.js';
import { User } from '../../models/User.js';
import { Vehicle, VEHICLE_TYPES, PHOTO_SLOTS, modelName } from '../../models/Vehicle.js';
import { Trip, TRIP_STATUSES } from '../../models/Trip.js';
import { Enquiry, Report, LoadRequest, SearchLog } from '../../models/Engagement.js';
import { endAllSessions } from '../auth/auth.service.js';
import { toVehicleDto } from '../vehicles/vehicles.routes.js';
import { syncTrips } from '../vehicles/vehicles.service.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const countMap = (keys, rows) => Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count ?? 0]));

router.get('/summary', asyncHandler(async (_req, res) => {
  const since7 = new Date(Date.now() - 7 * DAY_MS);
  const now = new Date();
  const [users, newUsers, tripsByStatus, tripsByType, openUpcoming, enquiries, enquiries7, matched, searches7, searchesWithResults7, topRoutes, topSearches, pendingRc, openReports, activeAlerts, recent, pendingPhotos] = await Promise.all([
    User.countDocuments({ isDemo: false }),
    User.countDocuments({ isDemo: false, createdAt: { $gt: since7 } }),
    Trip.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Trip.aggregate([{ $match: { status: 'open' } }, { $group: { _id: '$vehicleType', count: { $sum: 1 } } }]),
    Trip.countDocuments({ status: 'open', hidden: false, expiresAt: { $gt: now } }),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ createdAt: { $gt: since7 } }),
    Enquiry.countDocuments({ outcome: 'matched' }),
    SearchLog.countDocuments({ createdAt: { $gt: since7 } }),
    SearchLog.countDocuments({ createdAt: { $gt: since7 }, results: { $gt: 0 } }),
    Trip.aggregate([{ $group: { _id: { from: '$from.name', to: '$to.name' }, count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 5 }, { $project: { _id: 0, from: '$_id.from', to: '$_id.to', count: 1 } }]),
    SearchLog.aggregate([{ $match: { createdAt: { $gt: since7 } } }, { $group: { _id: { from: '$from', to: '$to' }, count: { $sum: 1 }, empty: { $sum: { $cond: [{ $eq: ['$results', 0] }, 1, 0] } } } }, { $sort: { count: -1 } }, { $limit: 5 }, { $project: { _id: 0, from: '$_id.from', to: '$_id.to', count: 1, empty: 1 } }]),
    Vehicle.countDocuments({ 'rc.status': 'pending' }),
    Report.countDocuments({ status: 'open' }),
    LoadRequest.countDocuments({ active: true }),
    Trip.find().sort({ createdAt: -1 }).limit(8).populate('driver', 'name').lean(),
    Vehicle.aggregate([{ $match: { active: true } }, { $unwind: '$photos' }, { $match: { 'photos.status': 'pending' } }, { $count: 'n' }]).then((r) => r[0]?.n ?? 0),
  ]);
  res.json({
    success: true,
    data: {
      generatedAt: now.toISOString(),
      totals: { users, newUsers7d: newUsers, openTrips: openUpcoming, enquiries, enquiries7d: enquiries7, matched, searches7d: searches7, searchSuccessRate7d: searches7 ? Math.round((searchesWithResults7 / searches7) * 100) : 0, pendingVerifications: pendingRc, pendingPhotos, openReports, activeAlerts },
      tripsByStatus: countMap(TRIP_STATUSES, tripsByStatus),
      openTripsByType: countMap(VEHICLE_TYPES, tripsByType),
      topRoutes,
      topSearches,
      recentTrips: recent.map((t) => ({ id: t._id, from: t.from.name, to: t.to.name, departDate: toDateStr(t.departDate), status: t.status, vehicleType: t.vehicleType, driver: t.driver?.name, hidden: t.hidden })),
    },
  });
}));

// ---- Vehicle photo review queue ----
router.get('/photos', asyncHandler(async (_req, res) => {
  const rows = await Vehicle.find({ active: true, 'photos.status': 'pending' }).populate('owner', 'name email').lean();
  const items = rows
    .flatMap((v) => v.photos.filter((p) => p.status === 'pending').map((p) => ({
      vehicleId: v._id, number: v.number, type: v.type, model: modelName(v), slot: p.slot, uploadedAt: p.uploadedAt,
      owner: v.owner && { id: v.owner._id, name: v.owner.name, email: v.owner.email },
    })))
    .sort((x, y) => new Date(x.uploadedAt) - new Date(y.uploadedAt))
    .slice(0, 200);
  res.json({ success: true, data: items });
}));

router.patch('/vehicles/:id/photos/:slot', validate({ params: idParams.extend({ slot: z.enum(PHOTO_SLOTS) }), body: z.object({ status: z.enum(['approved', 'rejected']), note: z.string().trim().max(200).default('') }) }), asyncHandler(async (req, res) => {
  const { id, slot } = req.validated.params;
  const v = await Vehicle.findById(id);
  const p = v?.photos.find((x) => x.slot === slot);
  if (!p) throw ApiError.notFound('Photo not found');
  Object.assign(p, { status: req.validated.body.status, note: req.validated.body.note, reviewedAt: new Date() });
  await v.save();
  await syncTrips(v);
  res.json({ success: true, data: toVehicleDto(v) });
}));

// Models typed by owners that are not in the catalogue (candidates to add to models.data.js).
router.get('/unlisted-models', asyncHandler(async (_req, res) => {
  const rows = await Vehicle.aggregate([
    { $match: { active: true, modelId: null, model: { $nin: ['', null] } } },
    { $group: { _id: { $toLower: '$model' }, name: { $first: '$model' }, type: { $first: '$type' }, count: { $sum: 1 } } },
    { $sort: { count: -1 } }, { $limit: 50 },
  ]);
  res.json({ success: true, data: rows.map((r) => ({ name: r.name, type: r.type, count: r.count })) });
}));

// ---- RC verification queue ----
router.get('/verifications', asyncHandler(async (_req, res) => {
  const rows = await Vehicle.find({ 'rc.status': 'pending' }).sort({ 'rc.submittedAt': 1 }).limit(100).populate('owner', 'name email phone').lean();
  res.json({ success: true, data: rows.map((v) => ({ ...toVehicleDto(v), submittedAt: v.rc.submittedAt, owner: v.owner && { id: v.owner._id, name: v.owner.name, email: v.owner.email, phone: v.owner.phone } })) });
}));

router.patch('/vehicles/:id/rc', validate({ params: idParams, body: z.object({ status: z.enum(['verified', 'rejected']), note: z.string().trim().max(200).default('') }) }), asyncHandler(async (req, res) => {
  const v = await Vehicle.findById(req.validated.params.id);
  if (!v || !v.rc.file) throw ApiError.notFound('Vehicle or document not found');
  v.rc.status = req.validated.body.status;
  v.rc.note = req.validated.body.note;
  v.rc.reviewedAt = new Date();
  await v.save();
  await syncTrips(v);
  res.json({ success: true, data: toVehicleDto(v) });
}));

// ---- Reports ----
router.get('/reports', validate({ query: z.object({ status: z.enum(['open', 'actioned', 'dismissed']).default('open') }) }), asyncHandler(async (req, res) => {
  const rows = await Report.find({ status: req.validated.query.status }).sort({ createdAt: -1 }).limit(100).populate('reporter', 'name email').lean();
  const tripIds = rows.filter((r) => r.targetType === 'trip').map((r) => r.targetId);
  const userIds = rows.filter((r) => r.targetType === 'user').map((r) => r.targetId);
  const [trips, users] = await Promise.all([Trip.find({ _id: { $in: tripIds } }).populate('driver', 'name email status').lean(), User.find({ _id: { $in: userIds } }).lean()]);
  const tMap = new Map(trips.map((t) => [String(t._id), t]));
  const uMap = new Map(users.map((u) => [String(u._id), u]));
  res.json({
    success: true,
    data: rows.map((r) => {
      const t = tMap.get(String(r.targetId));
      const u = r.targetType === 'user' ? uMap.get(String(r.targetId)) : t?.driver;
      return {
        id: r._id, reason: r.reason, details: r.details, status: r.status, actionNote: r.actionNote, createdAt: r.createdAt, targetType: r.targetType, targetId: r.targetId,
        reporter: r.reporter && { name: r.reporter.name, email: r.reporter.email },
        trip: t && { id: t._id, route: `${t.from.name} → ${t.to.name}`, hidden: t.hidden, status: t.status },
        user: u && { id: u._id, name: u.name, email: u.email, status: u.status },
      };
    }),
  });
}));

router.patch('/reports/:id', validate({ params: idParams, body: z.object({ status: z.enum(['actioned', 'dismissed']), action: z.enum(['none', 'hide-trip', 'block-user']).default('none'), note: z.string().trim().max(300).default('') }) }), asyncHandler(async (req, res) => {
  const r = await Report.findById(req.validated.params.id);
  if (!r) throw ApiError.notFound('Report not found');
  const { status, action, note } = req.validated.body;
  if (action === 'hide-trip') {
    if (r.targetType !== 'trip') throw ApiError.badRequest('This report is not about a trip');
    await Trip.updateOne({ _id: r.targetId }, { hidden: true });
  }
  if (action === 'block-user') {
    const userId = r.targetType === 'user' ? r.targetId : (await Trip.findById(r.targetId).lean())?.driver;
    if (!userId) throw ApiError.notFound('User not found');
    await blockUser(userId, req.user._id);
  }
  Object.assign(r, { status, actionNote: note || action, handledBy: req.user._id, handledAt: new Date() });
  await r.save();
  res.json({ success: true });
}));

async function blockUser(userId, adminId) {
  if (String(userId) === String(adminId)) throw ApiError.badRequest('You cannot block yourself');
  await User.updateOne({ _id: userId }, { status: 'blocked' });
  await Trip.updateMany({ driver: userId, status: 'open' }, { hidden: true });
  await endAllSessions(userId);
}

// ---- Users ----
router.get('/users', validate({ query: z.object({ q: z.string().trim().max(60).default(''), status: z.enum(['active', 'blocked']).optional() }) }), asyncHandler(async (req, res) => {
  const { q, status } = req.validated.query;
  const filter = { ...(status && { status }), ...(q && { $or: [{ email: new RegExp(escapeRegex(q), 'i') }, { name: new RegExp(escapeRegex(q), 'i') }, { phone: new RegExp(escapeRegex(q)) }] }) };
  const rows = await User.find(filter).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, data: rows.map((u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, roles: u.roles, status: u.status, rating: u.rating, isDemo: u.isDemo, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt })) });
}));

router.patch('/users/:id', validate({ params: idParams, body: z.object({ status: z.enum(['active', 'blocked']) }) }), asyncHandler(async (req, res) => {
  if (req.validated.body.status === 'blocked') await blockUser(req.validated.params.id, req.user._id);
  else await User.updateOne({ _id: req.validated.params.id }, { status: 'active' });
  res.json({ success: true });
}));

router.patch('/trips/:id', validate({ params: idParams, body: z.object({ hidden: z.boolean() }) }), asyncHandler(async (req, res) => {
  const t = await Trip.findByIdAndUpdate(req.validated.params.id, { hidden: req.validated.body.hidden }, { new: true });
  if (!t) throw ApiError.notFound('Trip not found');
  res.json({ success: true });
}));

export default router;
