import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { idParams, normalizeIndianPhone, objectId } from '../../utils/helpers.js';
import { User, publicUser } from '../../models/User.js';
import { Location } from '../../models/Location.js';
import { Review } from '../../models/Engagement.js';
import { Vehicle } from '../../models/Vehicle.js';
import { Trip } from '../../models/Trip.js';
import { endAllSessions } from '../auth/auth.service.js';

const router = Router();

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  await req.user.populate('homeCity', 'name state');
  res.json({ success: true, data: req.user.toSelf() });
}));

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(60).optional(),
  phone: z.string().trim().max(20).optional(),
  language: z.enum(['en', 'hi']).optional(),
  homeCity: objectId.nullable().optional(),
});

router.patch('/me', requireAuth, validate({ body: profileSchema }), asyncHandler(async (req, res) => {
  const { name, phone, language, homeCity } = req.validated.body;
  const u = req.user;
  if (name !== undefined) u.name = name;
  if (language !== undefined) u.language = language;
  if (homeCity !== undefined) {
    if (homeCity && !(await Location.exists({ _id: homeCity }))) throw ApiError.badRequest('Unknown city');
    u.homeCity = homeCity;
  }
  if (phone !== undefined) {
    const normalized = normalizeIndianPhone(phone);
    if (!normalized) throw ApiError.badRequest('Validation failed', [{ field: 'phone', message: 'Enter a valid 10-digit Indian mobile number' }]);
    if (normalized !== u.phone) {
      u.phone = normalized;
      u.phoneVerifiedAt = null;
    }
  }
  await u.save();
  await u.populate('homeCity', 'name state');
  res.json({ success: true, data: u.toSelf() });
}));

// Log out from every device.
router.post('/me/logout-all', requireAuth, asyncHandler(async (req, res) => {
  await endAllSessions(req.user._id);
  res.json({ success: true });
}));

// Public profile: no email/phone.
router.get('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.validated.params.id, status: 'active' }).lean();
  if (!user) throw ApiError.notFound('User not found');
  const [reviews, verifiedVehicles, tripsPosted] = await Promise.all([
    Review.find({ to: user._id }).sort({ createdAt: -1 }).limit(10).populate('from', 'name').lean(),
    Vehicle.countDocuments({ owner: user._id, 'rc.status': 'verified', active: true }),
    Trip.countDocuments({ driver: user._id }),
  ]);
  res.json({
    success: true,
    data: {
      ...publicUser(user),
      verifiedVehicles,
      tripsPosted,
      reviews: reviews.map((r) => ({ id: r._id, rating: r.rating, text: r.text, from: r.from?.name || 'User', createdAt: r.createdAt })),
    },
  });
}));

export default router;
