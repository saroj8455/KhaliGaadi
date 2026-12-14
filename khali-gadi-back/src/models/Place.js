import mongoose from 'mongoose';

// Denormalised copy of a Location inside trips / load requests (fast search, no joins).
export const placeSchema = new mongoose.Schema(
  {
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    name: { type: String, required: true },
    nameHi: { type: String, required: true },
    state: { type: String },
    geo: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
  },
  { _id: false }
);

export const toPlace = (loc) => ({ location: loc._id, name: loc.name.en, nameHi: loc.name.hi, state: loc.state, geo: loc.geo });
