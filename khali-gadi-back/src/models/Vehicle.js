import mongoose from 'mongoose';

export const GOODS_TYPES = ['mini-truck', 'pickup', 'tempo', 'truck', 'trailer', 'container'];
export const PASSENGER_TYPES = ['hatchback', 'sedan', 'suv', 'van'];
export const VEHICLE_TYPES = [...GOODS_TYPES, ...PASSENGER_TYPES];
export const VEHICLE_KINDS = ['goods', 'passenger'];
/** commercial = yellow/black plate with a permit (taxi); private = white plate, cost-sharing carpool only. */
export const REGISTRATIONS = ['commercial', 'private'];
export const kindOf = (type) => (PASSENGER_TYPES.includes(type) ? 'passenger' : 'goods');
export const BODY_TYPES = ['open', 'closed', 'container', 'refrigerated'];
export const RC_STATUSES = ['none', 'pending', 'verified', 'rejected'];
/** Guided photo tour: one photo per slot, in this order. */
export const PHOTO_SLOTS = ['front', 'side', 'back', 'cargo', 'cabin'];
export const PHOTO_STATUSES = ['pending', 'approved', 'rejected'];

const photoSchema = new mongoose.Schema(
  {
    slot: { type: String, enum: PHOTO_SLOTS, required: true },
    file: { type: String, required: true }, // <vehicleId>-<slot>-<rand>.webp in UPLOAD_DIR/vehicles; thumb = *-sm.webp
    status: { type: String, enum: PHOTO_STATUSES, default: 'pending' },
    note: { type: String, maxlength: 200, default: '' },
    uploadedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    number: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 15 },
    type: { type: String, enum: VEHICLE_TYPES, required: true },
    capacityTons: { type: Number, min: 0.1, max: 100, required() { return kindOf(this.type) === 'goods'; } },
    seats: { type: Number, min: 1, max: 40, required() { return kindOf(this.type) === 'passenger'; } }, // passenger seats, excluding the driver
    registration: { type: String, enum: REGISTRATIONS, default: 'commercial' },
    bodyType: { type: String, enum: BODY_TYPES, default: 'open' },
    // Model: from the catalogue (modelId set) or typed by the owner (modelId null).
    modelId: { type: String, default: null },
    make: { type: String, trim: true, maxlength: 40, default: '' },
    model: { type: String, trim: true, maxlength: 60, default: '' },
    photos: { type: [photoSchema], default: [] },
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

vehicleSchema.index({ 'photos.status': 1 });
vehicleSchema.index({ 'photos.file': 1 });

/** "Tata Ace Gold" or the owner's own text; '' when not set. */
export const modelName = (v) => [v.make, v.model].filter(Boolean).join(' ');

export const Vehicle = mongoose.model('Vehicle', vehicleSchema);
