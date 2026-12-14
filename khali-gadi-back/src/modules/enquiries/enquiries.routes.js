import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { idParams, toDateStr } from '../../utils/helpers.js';
import { Enquiry } from '../../models/Engagement.js';

const router = Router();
router.use(requireAuth);

// as=customer: drivers I contacted. as=driver: people who contacted me (both sides see each other's phone).
router.get('/', validate({ query: z.object({ as: z.enum(['customer', 'driver']).default('customer') }) }), asyncHandler(async (req, res) => {
  const asDriver = req.validated.query.as === 'driver';
  const rows = await Enquiry.find({ [asDriver ? 'driver' : 'customer']: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('trip', 'from to departDate status vehicleType')
    .populate(asDriver ? 'customer' : 'driver', 'name phone rating')
    .lean();
  res.json({
    success: true,
    data: rows.map((e) => {
      const other = asDriver ? e.customer : e.driver;
      return {
        id: e._id,
        trip: e.trip && { id: e.trip._id, from: e.trip.from.name, fromHi: e.trip.from.nameHi, to: e.trip.to.name, toHi: e.trip.to.nameHi, departDate: toDateStr(e.trip.departDate), status: e.trip.status, vehicleType: e.trip.vehicleType },
        counterpart: other && { id: other._id, name: other.name, phone: other.phone, rating: other.rating },
        channel: e.channel,
        outcome: e.outcome,
        canReview: asDriver ? !e.reviewedByDriver : !e.reviewedByCustomer,
        createdAt: e.createdAt,
      };
    }),
  });
}));

router.patch('/:id/outcome', validate({ params: idParams, body: z.object({ outcome: z.enum(['matched', 'not-matched']) }) }), asyncHandler(async (req, res) => {
  const e = await Enquiry.findOne({ _id: req.validated.params.id, $or: [{ customer: req.user._id }, { driver: req.user._id }] });
  if (!e) throw ApiError.notFound('Enquiry not found');
  e.outcome = req.validated.body.outcome;
  e.outcomeAt = new Date();
  await e.save();
  res.json({ success: true, data: { id: e._id, outcome: e.outcome } });
}));

export default router;
