import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { en: { type: String, required: true }, hi: { type: String, required: true } },
    state: { type: String, required: true },
    geo: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
    popularity: { type: Number, default: 0 },
  },
  { versionKey: false }
);
locationSchema.index({ geo: '2dsphere' });
locationSchema.index({ 'name.en': 1 });

export const Location = mongoose.model('Location', locationSchema);
