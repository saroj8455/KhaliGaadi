import mongoose from 'mongoose';

export const VEHICLE_TYPES = ['mini-truck', 'pickup', 'tempo', 'truck', 'trailer', 'container'];
export const BODY_TYPES = ['open', 'closed', 'container', 'refrigerated'];
export const RC_STATUSES = ['none', 'pending', 'verified', 'rejected'];

const vehicleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    number: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 15 },
    type: { type: String, enum: VEHICLE_TYPES, required: true },
    capacityTons: { type: Number, required: true, min: 0.1, max: 100 },
    bodyType: { type: String, enum: BODY_TYPES, default: 'open' },
    rc: {
      file: { type: String, default: null }, // file name inside UPLOAD_DIR/rc (private)
      mime: { type: String, default: null },
      status: { type: String, enum: RC_STATUSES, default: 'none', index: true },
      note: { type: String, maxlength: 200, default: '' },
      submittedAt: Date,
      reviewedAt: Date,
    },
    active: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

export const Vehicle = mongoose.model('Vehicle', vehicleSchema);
