import { Router } from 'express';
import { dbState } from '../config/db.js';
import authRoutes from '../modules/auth/auth.routes.js';
import userRoutes from '../modules/users/users.routes.js';
import locationRoutes from '../modules/locations/locations.routes.js';
import vehicleRoutes from '../modules/vehicles/vehicles.routes.js';
import tripRoutes from '../modules/trips/trips.routes.js';
import enquiryRoutes from '../modules/enquiries/enquiries.routes.js';
import reviewRoutes from '../modules/reviews/reviews.routes.js';
import reportRoutes from '../modules/reports/reports.routes.js';
import loadRequestRoutes from '../modules/load-requests/load-requests.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import metaRoutes from '../modules/meta/meta.routes.js';
import mediaRoutes from '../modules/media/media.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const db = dbState();
  res.status(db === 'connected' ? 200 : 503).json({ success: db === 'connected', status: db === 'connected' ? 'ok' : 'degraded', db, uptime: process.uptime() });
});

router.use('/meta', metaRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/locations', locationRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/trips', tripRoutes);
router.use('/enquiries', enquiryRoutes);
router.use('/reviews', reviewRoutes);
router.use('/reports', reportRoutes);
router.use('/load-requests', loadRequestRoutes);
router.use('/admin', adminRoutes);
router.use('/media', mediaRoutes);

export default router;
