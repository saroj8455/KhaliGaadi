import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    emailVerifiedAt: { type: Date },
    name: { type: String, trim: true, maxlength: 60, default: '' },
    phone: { type: String, trim: true, default: '' }, // +91XXXXXXXXXX, required before posting/contacting
    phoneVerifiedAt: { type: Date, default: null }, // set once phone OTP exists (backlog)
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    homeCity: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    roles: { type: [{ type: String, enum: ['user', 'admin'] }], default: ['user'] },
    // Lets us add Firebase/SMS later and link it to the same account.
    authProviders: [{ _id: false, type: { type: String, enum: ['email-otp', 'firebase', 'sms-otp'] }, ref: String }],
    rating: { avg: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
    status: { type: String, enum: ['active', 'blocked'], default: 'active', index: true },
    isDemo: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, versionKey: false }
);

userSchema.virtual('profileComplete').get(function () {
  return Boolean(this.name && this.phone);
});

userSchema.methods.toSelf = function () {
  return {
    id: this._id,
    email: this.email,
    name: this.name,
    phone: this.phone,
    phoneVerified: Boolean(this.phoneVerifiedAt),
    language: this.language,
    homeCity: this.homeCity,
    roles: this.roles,
    rating: this.rating,
    profileComplete: this.profileComplete,
    createdAt: this.createdAt,
  };
};

/** Safe for anyone to see. Never includes email or phone. */
export const publicUser = (u) =>
  u && { id: u._id, name: u.name || 'KhaliGaadi user', rating: u.rating, memberSince: u.createdAt, phoneVerified: Boolean(u.phoneVerifiedAt) };

export const User = mongoose.model('User', userSchema);
