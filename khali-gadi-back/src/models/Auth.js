import mongoose from 'mongoose';

// One document per email: current OTP + send counters. Purged by TTL after the hourly window.
const otpSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ['email'], default: 'email' },
    target: { type: String, required: true, unique: true },
    codeHash: { type: String, required: true },
    codeExpiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    sendCount: { type: Number, default: 0 },
    windowStart: { type: Date, default: Date.now },
    lastSentAt: { type: Date, default: Date.now },
    purgeAt: { type: Date, required: true },
  },
  { versionKey: false }
);
otpSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

// Refresh-token sessions (opaque token, only its HMAC is stored).
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String, maxlength: 300 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false }
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpRequest = mongoose.model('OtpRequest', otpSchema);
export const Session = mongoose.model('Session', sessionSchema);
