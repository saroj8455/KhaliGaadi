import mongoose from 'mongoose';
import { placeSchema } from './Place.js';
import { VEHICLE_TYPES } from './Vehicle.js';

const { ObjectId } = mongoose.Schema.Types;

// Created when a logged-in customer reveals a driver's number for a trip.
const enquirySchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: 'Trip', required: true },
    customer: { type: ObjectId, ref: 'User', required: true, index: true },
    driver: { type: ObjectId, ref: 'User', required: true, index: true },
    channel: { type: String, enum: ['call', 'whatsapp'], default: 'call' },
    outcome: { type: String, enum: ['unknown', 'matched', 'not-matched'], default: 'unknown' },
    outcomeAt: Date,
    followupSentAt: { type: Date, default: null },
    reviewedByCustomer: { type: Boolean, default: false },
    reviewedByDriver: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);
enquirySchema.index({ trip: 1, customer: 1 }, { unique: true });

const reviewSchema = new mongoose.Schema(
  {
    enquiry: { type: ObjectId, ref: 'Enquiry', required: true },
    from: { type: ObjectId, ref: 'User', required: true },
    to: { type: ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    text: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true, versionKey: false }
);
reviewSchema.index({ enquiry: 1, from: 1 }, { unique: true });

export const REPORT_REASONS = ['fraud', 'spam', 'wrong-info', 'abusive', 'prohibited-goods', 'other'];
const reportSchema = new mongoose.Schema(
  {
    reporter: { type: ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['user', 'trip'], required: true },
    targetId: { type: ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['open', 'actioned', 'dismissed'], default: 'open', index: true },
    actionNote: { type: String, maxlength: 300, default: '' },
    handledBy: { type: ObjectId, ref: 'User' },
    handledAt: Date,
  },
  { timestamps: true, versionKey: false }
);

// "Notify me when a vehicle is going on this route."
const loadRequestSchema = new mongoose.Schema(
  {
    customer: { type: ObjectId, ref: 'User', required: true, index: true },
    from: { type: placeSchema, required: true },
    to: { type: placeSchema, required: true },
    dateFrom: { type: Date, required: true },
    dateTo: { type: Date, required: true },
    vehicleTypes: { type: [{ type: String, enum: VEHICLE_TYPES }], default: [] },
    active: { type: Boolean, default: true },
    notifiedCount: { type: Number, default: 0 },
    lastNotifiedAt: Date,
  },
  { timestamps: true, versionKey: false }
);
loadRequestSchema.index({ active: 1, 'from.location': 1, 'to.location': 1 });

// Lightweight search analytics (liquidity metric). Auto-deleted after 90 days.
const searchLogSchema = new mongoose.Schema(
  {
    from: String,
    to: String,
    date: String,
    results: Number,
    user: { type: ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);
searchLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
export const Review = mongoose.model('Review', reviewSchema);
export const Report = mongoose.model('Report', reportSchema);
export const LoadRequest = mongoose.model('LoadRequest', loadRequestSchema);
export const SearchLog = mongoose.model('SearchLog', searchLogSchema);
