import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { DAY_MS, objectId } from '../../utils/helpers.js';
import { Report, REPORT_REASONS } from '../../models/Engagement.js';
import { Trip } from '../../models/Trip.js';
import { User } from '../../models/User.js';
import { sendMailSafe } from '../mail/mail.service.js';
import { templates } from '../mail/templates.js';

const router = Router();

router.post('/', requireAuth, validate({ body: z.object({ targetType: z.enum(['user', 'trip']), targetId: objectId, reason: z.enum(REPORT_REASONS), details: z.string().trim().max(500).default('') }) }),
  asyncHandler(async (req, res) => {
    const { targetType, targetId, reason, details } = req.validated.body;
    const exists = targetType === 'trip' ? await Trip.exists({ _id: targetId }) : await User.exists({ _id: targetId });
    if (!exists) throw ApiError.notFound('Not found');
    if ((await Report.countDocuments({ reporter: req.user._id, createdAt: { $gt: new Date(Date.now() - DAY_MS) } })) >= 10) throw ApiError.tooMany('Report limit reached for today');
    if (await Report.exists({ reporter: req.user._id, targetId, status: 'open' })) throw ApiError.conflict('You already reported this. Our team is reviewing it.');

    await Report.create({ reporter: req.user._id, targetType, targetId, reason, details });
    if (env.ownerEmail) sendMailSafe({ to: env.ownerEmail, ...templates.reportAlert({ reason, targetType, targetId, details, reporterEmail: req.user.email }) });
    res.status(201).json({ success: true });
  }));

export default router;
