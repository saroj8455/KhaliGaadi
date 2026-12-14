import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requestOtp, verifyOtp, startSession, rotateSession, endSession } from './auth.service.js';

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, code: 'RATE_LIMITED', message: 'Too many attempts from this network. Try again later.' },
});

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(254);

router.post(
  '/otp/request',
  otpLimiter,
  validate({ body: z.object({ email }) }),
  asyncHandler(async (req, res) => {
    const data = await requestOtp(req.validated.body.email);
    res.json({ success: true, data });
  })
);

router.post(
  '/otp/verify',
  otpLimiter,
  validate({ body: z.object({ email, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'), language: z.enum(['en', 'hi']).optional() }) }),
  asyncHandler(async (req, res) => {
    const { email: e, code, language } = req.validated.body;
    const user = await verifyOtp(e, code, language);
    const accessToken = await startSession(user, req, res);
    res.json({ success: true, data: { accessToken, user: user.toSelf() } });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { user, accessToken } = await rotateSession(req, res);
    res.json({ success: true, data: { accessToken, user: user.toSelf() } });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await endSession(req, res);
    res.json({ success: true });
  })
);

export default router;
