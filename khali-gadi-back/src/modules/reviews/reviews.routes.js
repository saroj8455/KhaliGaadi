import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { objectId } from '../../utils/helpers.js';
import { Enquiry, Review } from '../../models/Engagement.js';
import { User } from '../../models/User.js';

const router = Router();

export async function recomputeRating(userId) {
  const [agg] = await Review.aggregate([{ $match: { to: userId } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  await User.updateOne({ _id: userId }, { rating: { avg: agg ? Math.round(agg.avg * 10) / 10 : 0, count: agg?.count || 0 } });
}

router.post('/', requireAuth, validate({ body: z.object({ enquiryId: objectId, rating: z.coerce.number().int().min(1).max(5), text: z.string().trim().max(300).default('') }) }),
  asyncHandler(async (req, res) => {
    const { enquiryId, rating, text } = req.validated.body;
    const e = await Enquiry.findById(enquiryId);
    if (!e) throw ApiError.notFound('Enquiry not found');
    const me = String(req.user._id);
    const asCustomer = String(e.customer) === me;
    if (!asCustomer && String(e.driver) !== me) throw ApiError.forbidden();
    if (asCustomer ? e.reviewedByCustomer : e.reviewedByDriver) throw ApiError.conflict('You already rated this');

    const to = asCustomer ? e.driver : e.customer;
    await Review.create({ enquiry: e._id, from: req.user._id, to, rating, text });
    if (asCustomer) e.reviewedByCustomer = true;
    else e.reviewedByDriver = true;
    if (e.outcome === 'unknown') { e.outcome = 'matched'; e.outcomeAt = new Date(); }
    await e.save();
    await recomputeRating(to);
    res.status(201).json({ success: true });
  }));

export default router;
