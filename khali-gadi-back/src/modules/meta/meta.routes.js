import { Router } from 'express';
import { env } from '../../config/env.js';
import { VEHICLE_TYPES, GOODS_TYPES, PASSENGER_TYPES, REGISTRATIONS, BODY_TYPES } from '../../models/Vehicle.js';
import { REPORT_REASONS } from '../../models/Engagement.js';
import { NEARBY_RADIUS_KM, PRIVATE_RATE_PER_KM } from '../trips/trips.service.js';

const router = Router();

// Public, cacheable app configuration for the frontend.
router.get('/', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({
    success: true,
    data: { appName: 'KhaliGaadi', supportEmail: env.supportEmail || null, vehicleTypes: VEHICLE_TYPES, goodsTypes: GOODS_TYPES, passengerTypes: PASSENGER_TYPES, registrations: REGISTRATIONS, privateRatePerKm: PRIVATE_RATE_PER_KM, bodyTypes: BODY_TYPES, reportReasons: REPORT_REASONS, nearbyRadiusKm: NEARBY_RADIUS_KM },
  });
});

export default router;
