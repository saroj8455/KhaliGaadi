// Demo data so the app is not empty: demo drivers (*.local emails, never mailed), vehicles and open trips.
// Usage: npm run seed            (adds demo data if none exists)
//        npm run seed -- --reset (removes all demo data first, then re-adds it)
// Real users' data is never touched.
import { connectDB, disconnectDB, prepareDatabase } from '../src/config/db.js';
import '../src/models/index.js';
import { User } from '../src/models/User.js';
import { Vehicle } from '../src/models/Vehicle.js';
import { MODELS_BY_ID } from '../src/modules/vehicles/models.data.js';
import { vehicleTripFields } from '../src/modules/vehicles/vehicles.service.js';
import { privateSeatCap, routeKm } from '../src/modules/trips/trips.service.js';
import { Trip } from '../src/models/Trip.js';
import { Location } from '../src/models/Location.js';
import { Enquiry, Review } from '../src/models/Engagement.js';
import { toPlace } from '../src/models/Place.js';
import { ensureLocationsSeeded } from '../src/modules/locations/locations.service.js';
import { DAY_MS, dateOnly, todayIST } from '../src/utils/helpers.js';

await connectDB();
await prepareDatabase();
await ensureLocationsSeeded();

if (process.argv.includes('--reset')) {
  const demoUsers = await User.find({ isDemo: true }).select('_id').lean();
  const ids = demoUsers.map((u) => u._id);
  await Promise.all([
    Trip.deleteMany({ isDemo: true }),
    Vehicle.deleteMany({ isDemo: true }),
    Enquiry.deleteMany({ $or: [{ driver: { $in: ids } }, { customer: { $in: ids } }] }),
    Review.deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] }),
  ]);
  await User.deleteMany({ isDemo: true });
  console.log('Removed demo data');
}

if (await User.exists({ isDemo: true })) {
  console.log('Demo data already present (use --reset to recreate).');
  await disconnectDB();
  process.exit(0);
}

const drivers = [
  ['Ramesh Yadav', '9000000001', 4.8, 23], ['Sunil Patil', '9000000002', 4.6, 15], ['Imran Shaikh', '9000000003', 4.9, 31],
  ['Gurpreet Singh', '9000000004', 4.5, 9], ['Mahesh Gowda', '9000000005', 4.7, 12], ['Anil Sharma', '9000000006', 4.3, 6],
  ['Vikram Rao', '9000000007', 4.8, 41], ['Deepak Verma', '9000000008', 4.6, 18], ['Priya Nair', '9000000009', 4.9, 7],
];
const users = await User.insertMany(drivers.map(([name, phone, avg, count], i) => ({
  email: `driver${i + 1}@demo.khaligaadi.local`, emailVerifiedAt: new Date(), name, phone: `+91${phone}`, language: i % 2 ? 'hi' : 'en',
  rating: { avg, count }, isDemo: true, authProviders: [{ type: 'email-otp', ref: `driver${i + 1}@demo.khaligaadi.local` }],
})));

const vehicleSpecs = [
  ['MH12AB1234', 'tempo', 2.5, 'closed', 'verified', 'tata-407-container'], ['MH14CD5678', 'pickup', 1.5, 'open', 'verified', 'mahindra-bolero-pikup'],
  ['MH04EF4321', 'truck', 12, 'open', 'none', 'ashok-leyland-ecomet-1615'], ['PB10GH1111', 'trailer', 25, 'open', 'verified', 'tata-signa-4018s'],
  ['KA01JK2222', 'mini-truck', 1, 'closed', 'pending', 'tata-ace-gold'], ['RJ14LM3333', 'container', 18, 'container', 'none', 'size-32ft-mxl'],
];
const vehicles = await Vehicle.insertMany(vehicleSpecs.map(([number, type, capacityTons, bodyType, rcStatus, modelId], i) => ({
  owner: users[i]._id, number, type, capacityTons, bodyType, isDemo: true,
  modelId, make: MODELS_BY_ID.get(modelId).make, model: MODELS_BY_ID.get(modelId).model, rc: { status: rcStatus === 'pending' ? 'none' : rcStatus, note: '' },
})));

const loc = async (name) => toPlace(await Location.findOne({ 'name.en': name }).lean());
const routes = [
  ['Mumbai', 'Pune', ['Lonavala']], ['Pune', 'Mumbai', ['Lonavala']], ['Pune', 'Nashik', []], ['Nashik', 'Mumbai', ['Thane']],
  ['Mumbai', 'Ahmedabad', ['Vapi', 'Surat', 'Vadodara']], ['Ahmedabad', 'Mumbai', ['Vadodara', 'Surat']], ['Delhi', 'Jaipur', ['Gurugram']],
  ['Jaipur', 'Delhi', []], ['Ludhiana', 'Delhi', ['Ambala', 'Panipat']], ['Bengaluru', 'Chennai', ['Hosur']], ['Chennai', 'Bengaluru', []],
  ['Hyderabad', 'Bengaluru', []], ['Indore', 'Mumbai', ['Nashik']], ['Surat', 'Pune', []], ['Kolhapur', 'Pune', ['Satara']],
  ['Bhiwandi', 'Nagpur', ['Nashik', 'Aurangabad']], ['Lucknow', 'Kanpur', []], ['Delhi', 'Lucknow', ['Agra']],
];
const today = dateOnly(todayIST()).getTime();
const trips = [];
for (let i = 0; i < routes.length * 2; i++) {
  const [f, t, via] = routes[i % routes.length];
  const vIdx = i % vehicles.length;
  const v = vehicles[vIdx];
  const depart = new Date(today + ((i * 3) % 14) * DAY_MS);
  const flexDays = i % 3;
  trips.push({
    driver: users[vIdx]._id, vehicle: v._id, ...vehicleTripFields(v),
    from: await loc(f), to: await loc(t), via: await Promise.all(via.map(loc)), departDate: depart, flexDays,
    capacity: i % 2 ? { mode: 'part', tons: Math.max(0.5, Math.round(v.capacityTons * 0.5 * 10) / 10) } : { mode: 'full', tons: v.capacityTons },
    price: { amount: i % 4 === 3 ? null : Math.round((v.capacityTons * 900 + 1500) / 100) * 100, negotiable: i % 3 !== 0 },
    notes: ['Returning empty after delivery. Loading help available.', 'Wapsi khali hai, saamaan ho to call karein.', 'Covered body, good for furniture.', ''][i % 4],
    expiresAt: new Date(depart.getTime() + (flexDays + 1) * DAY_MS), isDemo: true,
  });
}

// Passenger demo: two taxis (commercial permit) and one private carpool (cost sharing, capped per seat).
const passengerSpecs = [
  ['MH12TX4455', 'maruti-dzire-tour', 'commercial'], ['DL1CT7788', 'toyota-innova-crysta', 'commercial'], ['KA05MN9090', 'maruti-ertiga', 'private'],
];
const cars = await Vehicle.insertMany(passengerSpecs.map(([number, modelId, registration], i) => {
  const m = MODELS_BY_ID.get(modelId);
  return { owner: users[6 + i]._id, number, type: m.type, seats: m.seats, registration, bodyType: 'closed', isDemo: true, modelId, make: m.make, model: m.model, rc: { status: 'verified', note: '' } };
}));
const carRoutes = [
  ['Mumbai', 'Pune', ['Lonavala']], ['Pune', 'Mumbai', []], ['Delhi', 'Jaipur', ['Gurugram']], ['Jaipur', 'Delhi', []],
  ['Bengaluru', 'Chennai', ['Hosur']], ['Chennai', 'Bengaluru', []], ['Delhi', 'Lucknow', ['Agra']], ['Pune', 'Nashik', []], ['Bengaluru', 'Hyderabad', []],
];
for (let i = 0; i < carRoutes.length; i++) {
  const [f, t, via] = carRoutes[i];
  const cIdx = i % cars.length;
  const v = cars[cIdx];
  const places = { from: await loc(f), to: await loc(t), via: await Promise.all(via.map(loc)) };
  const depart = new Date(today + ((i * 2 + 1) % 12) * DAY_MS);
  const km = routeKm(places);
  let capacity, price;
  if (v.registration === 'private') {
    capacity = { mode: 'part', seats: 3 };
    price = { amount: Math.round((privateSeatCap(km) * 0.8) / 10) * 10, negotiable: false, per: 'seat' };
  } else if (i % 2) {
    capacity = { mode: 'part', seats: Math.min(v.seats, 3) };
    price = { amount: Math.round((km * 4) / 50) * 50, negotiable: true, per: 'seat' };
  } else {
    capacity = { mode: 'full', seats: v.seats };
    price = { amount: Math.round((km * (v.type === 'suv' ? 16 : 11)) / 100) * 100, negotiable: true, per: 'trip' };
  }
  trips.push({
    driver: users[6 + cIdx]._id, vehicle: v._id, ...vehicleTripFields(v), ...places, departDate: depart, flexDays: 0, capacity, price,
    notes: ['Return taxi, AC, luggage carrier on top.', 'Wapsi khali gaadi, sawari ho to call karein.', 'Office commute back home, sharing fuel and toll.'][cIdx],
    expiresAt: new Date(depart.getTime() + DAY_MS), isDemo: true,
  });
}
await Trip.insertMany(trips);
console.log(`Inserted ${users.length} demo drivers, ${vehicles.length + cars.length} vehicles, ${trips.length} trips`);
await disconnectDB();
