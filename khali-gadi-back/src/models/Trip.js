import mongoose from 'mongoose';
import { placeSchema } from './Place.js';
import { VEHICLE_TYPES, VEHICLE_KINDS, REGISTRATIONS } from './Vehicle.js';

export const TRIP_STATUSES = ['open', 'filled', 'cancelled', 'expired'];

// A down trip: a vehicle returning (mostly empty) that offers its capacity on a route.
const tripSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    vehicleType: { type: String, enum: VEHICLE_TYPES, required: true },
    vehicleNumber: { type: String, required: true },
    vehicleVerified: { type: Boolean, default: false },
    kind: { type: String, enum: VEHICLE_KINDS, default: 'goods', index: true }, // goods load or passenger seats
    vehicleRegistration: { type: String, enum: REGISTRATIONS, default: 'commercial' },
    vehicleModel: { type: String, default: '' }, // copied from the vehicle, e.g. "Tata Ace Gold"
    vehiclePhotos: { type: [{ _id: false, slot: String, file: String }], default: [] }, // approved photos only
    from: { type: placeSchema, required: true },
    to: { type: placeSchema, required: true },
    via: { type: [placeSchema], default: [] },
    departDate: { type: Date, required: true },
    flexDays: { type: Number, min: 0, max: 3, default: 0 },
    capacity: {
      mode: { type: String, enum: ['full', 'part'], default: 'full' },
      tons: { type: Number, min: 0.1, max: 100 }, // goods
      seats: { type: Number, min: 1, max: 40 }, // passenger: seats offered
    },
    price: { amount: { type: Number, min: 0, max: 10000000, default: null }, negotiable: { type: Boolean, default: true }, per: { type: String, enum: ['trip', 'seat'], default: 'trip' } },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    status: { type: String, enum: TRIP_STATUSES, default: 'open' },
    hidden: { type: Boolean, default: false }, // hidden by admin moderation
    stats: { views: { type: Number, default: 0 }, enquiries: { type: Number, default: 0 } },
    expiresAt: { type: Date, required: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

tripSchema.index({ status: 1, 'from.location': 1, 'to.location': 1, departDate: 1 });
tripSchema.index({ status: 1, 'via.location': 1 });
tripSchema.index({ 'from.geo': '2dsphere' });
tripSchema.index({ driver: 1, createdAt: -1 });
tripSchema.index({ status: 1, expiresAt: 1 });

export const Trip = mongoose.model('Trip', tripSchema);
