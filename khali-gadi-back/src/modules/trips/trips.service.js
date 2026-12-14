import { Trip } from '../../models/Trip.js';
import { Location } from '../../models/Location.js';
import { Vehicle, kindOf } from '../../models/Vehicle.js';
import { photoUrl, thumbName, vehicleTripFields } from '../vehicles/vehicles.service.js';
import { LoadRequest, SearchLog, Enquiry } from '../../models/Engagement.js';
import { toPlace } from '../../models/Place.js';
import { publicUser } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { DAY_MS, dateOnly, maskPlate, toDateStr, todayIST } from '../../utils/helpers.js';
import { sendMailSafe } from '../mail/mail.service.js';
import { templates } from '../mail/templates.js';
import { logger } from '../../utils/logger.js';

export const NEARBY_RADIUS_KM = 50;
const MAX_OPEN_TRIPS = 20;
const MAX_DAYS_AHEAD = 60;
const EARTH_KM = 6378.1;
// Private (white-plate) cars may only share running costs (docs/05, docs/07 D17). The per-seat price is capped at
// PRIVATE_RATE_PER_KM × road distance, with straight-line distance × ROAD_FACTOR as the road estimate.
export const PRIVATE_RATE_PER_KM = 3;
export const ROAD_FACTOR = 1.3;
const MIN_SEAT_CAP = 50;
// Passenger trips are public only while the vehicle RC stays verified.
const VERIFIED_IF_PASSENGER = { $or: [{ kind: { $ne: 'passenger' } }, { vehicleVerified: true }] };

const placeDto = (p) => ({ id: p.location, name: p.name, nameHi: p.nameHi, state: p.state });

export function toTripDto(t, viewer) {
  const driverId = String(t.driver?._id ?? t.driver);
  const isOwner = Boolean(viewer && String(viewer._id) === driverId);
  const isAdmin = Boolean(viewer?.roles?.includes('admin'));
  return {
    id: t._id,
    from: placeDto(t.from),
    to: placeDto(t.to),
    via: (t.via || []).map(placeDto),
    departDate: toDateStr(t.departDate),
    flexDays: t.flexDays,
    capacity: t.capacity,
    price: t.price,
    notes: t.notes,
    status: t.status,
    kind: t.kind || 'goods',
    vehicleType: t.vehicleType,
    vehicleRegistration: t.vehicleRegistration || 'commercial',
    vehicleNumber: isOwner || isAdmin ? t.vehicleNumber : maskPlate(t.vehicleNumber),
    vehicleId: isOwner ? t.vehicle : undefined,
    vehicleVerified: t.vehicleVerified,
    vehicleModel: t.vehicleModel || '',
    vehiclePhotos: (t.vehiclePhotos || []).map((p) => ({ slot: p.slot, url: photoUrl(p.file), thumb: photoUrl(thumbName(p.file)) })),
    driver: t.driver?._id ? publicUser(t.driver) : { id: t.driver },
    isOwner,
    ...(isOwner || isAdmin ? { stats: t.stats, hidden: t.hidden } : {}),
    createdAt: t.createdAt,
  };
}

const routeLabel = (t, lang = 'en') => (lang === 'hi' ? `${t.from.nameHi} → ${t.to.nameHi}` : `${t.from.name} → ${t.to.name}`);
const dateLabel = (d, lang = 'en') => new Date(d).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

async function loadPlaces(fromId, toId, viaIds = []) {
  const ids = [fromId, toId, ...viaIds];
  if (new Set(ids.map(String)).size !== ids.length) throw ApiError.badRequest('From, To and via cities must all be different');
  const locs = await Location.find({ _id: { $in: ids } }).lean();
  const byId = new Map(locs.map((l) => [String(l._id), l]));
  const get = (id) => {
    const l = byId.get(String(id));
    if (!l) throw ApiError.badRequest('Unknown city selected');
    return toPlace(l);
  };
  return { from: get(fromId), to: get(toId), via: viaIds.map(get) };
}

function validateDate(departDate) {
  const today = todayIST();
  const max = toDateStr(dateOnly(today).getTime() + MAX_DAYS_AHEAD * DAY_MS);
  if (departDate < today) throw ApiError.badRequest('Departure date cannot be in the past');
  if (departDate > max) throw ApiError.badRequest(`You can post trips up to ${MAX_DAYS_AHEAD} days ahead`);
}

const expiryFor = (departDate, flexDays) => new Date(dateOnly(departDate).getTime() + (flexDays + 1) * DAY_MS);

export async function createTrip(user, body) {
  validateDate(body.departDate);
  const vehicle = await Vehicle.findOne({ _id: body.vehicleId, owner: user._id, active: true });
  if (!vehicle) throw ApiError.badRequest('Select one of your vehicles');
  if ((await Trip.countDocuments({ driver: user._id, status: 'open' })) >= MAX_OPEN_TRIPS) throw ApiError.badRequest(`You can have up to ${MAX_OPEN_TRIPS} open trips`);

  const places = await loadPlaces(body.fromId, body.toId, body.viaIds);
  const offer = capacityAndPrice(vehicle, body, places);
  const trip = await Trip.create({
    driver: user._id,
    vehicle: vehicle._id,
    ...vehicleTripFields(vehicle),
    ...places,
    departDate: dateOnly(body.departDate),
    flexDays: body.flexDays,
    ...offer,
    notes: body.notes,
    expiresAt: expiryFor(body.departDate, body.flexDays),
  });
  notifyLoadRequests(trip).catch((err) => logger.error('load-request matching failed:', err.message));
  return trip;
}

export async function updateTrip(user, trip, body) {
  if (trip.status !== 'open') throw ApiError.conflict('Only open trips can be edited');
  if (body.departDate) validateDate(body.departDate);
  const changeVehicle = body.vehicleId && String(body.vehicleId) !== String(trip.vehicle);
  const vehicle = await Vehicle.findOne({ _id: changeVehicle ? body.vehicleId : trip.vehicle, owner: user._id, active: true });
  if (!vehicle) throw ApiError.badRequest('Select one of your vehicles');
  if (changeVehicle) Object.assign(trip, { vehicle: vehicle._id, ...vehicleTripFields(vehicle) });
  if (body.fromId || body.toId || body.viaIds) {
    Object.assign(trip, await loadPlaces(body.fromId ?? trip.from.location, body.toId ?? trip.to.location, body.viaIds ?? trip.via.map((p) => p.location)));
  }
  if (body.departDate) trip.departDate = dateOnly(body.departDate);
  if (body.flexDays !== undefined) trip.flexDays = body.flexDays;
  const merged = {
    capacityMode: body.capacityMode ?? trip.capacity.mode,
    capacityTons: body.capacityTons ?? trip.capacity.tons,
    seats: body.seats ?? trip.capacity.seats,
    priceAmount: body.priceAmount !== undefined ? body.priceAmount : trip.price.amount,
    pricePer: body.pricePer ?? trip.price.per,
    negotiable: body.negotiable ?? trip.price.negotiable,
  };
  // Switching between goods and passenger vehicles keeps the old tons/seats out of the new offer.
  if (changeVehicle) Object.assign(merged, { capacityTons: body.capacityTons, seats: body.seats, pricePer: body.pricePer });
  Object.assign(trip, capacityAndPrice(vehicle, merged, trip));
  if (body.notes !== undefined) trip.notes = body.notes;
  trip.expiresAt = expiryFor(toDateStr(trip.departDate), trip.flexDays);
  await trip.save();
  return trip;
}

/** Straight-line km along [from, ...via, to], times ROAD_FACTOR, rounded. */
export function routeKm({ from, via = [], to }) {
  const seq = [from, ...via, to];
  let km = 0;
  for (let i = 1; i < seq.length; i++) km += distanceKm(seq[i - 1].geo.coordinates, seq[i].geo.coordinates);
  return Math.round(km * ROAD_FACTOR);
}

/** Cap for the post-trip form: route km and the private per-seat cap. */
export async function fareCap(fromId, toId, viaIds = []) {
  const places = await loadPlaces(fromId, toId, viaIds);
  const km = routeKm(places);
  return { km, maxPerSeat: privateSeatCap(km), ratePerKm: PRIVATE_RATE_PER_KM };
}

/** Highest per-seat price a private car may ask on this route (rounded up to ₹10). */
export const privateSeatCap = (km) => Math.max(MIN_SEAT_CAP, Math.ceil((km * PRIVATE_RATE_PER_KM) / 10) * 10);

/**
 * Builds the trip capacity + price from the vehicle and the request, and enforces the rules:
 * goods → tons; passenger → seats, RC-verified vehicle only; private car → seat sharing at cost (capped price per seat).
 */
function capacityAndPrice(vehicle, b, places) {
  const mode = b.capacityMode || 'full';
  const amount = b.priceAmount ?? null;
  if (kindOf(vehicle.type) === 'goods') {
    if (mode === 'part' && !b.capacityTons) throw ApiError.badRequest('Enter the free capacity in tons', [{ field: 'capacityTons', message: 'Required for part load' }]);
    return {
      capacity: { mode, tons: mode === 'full' ? vehicle.capacityTons : b.capacityTons, seats: undefined },
      price: { amount, negotiable: b.negotiable ?? true, per: 'trip' },
    };
  }
  if (vehicle.rc?.status !== 'verified') {
    throw new ApiError(403, 'Passenger trips need a verified vehicle. Upload the RC in My vehicles and wait for approval.', undefined, 'VEHICLE_NOT_VERIFIED');
  }
  const seats = mode === 'full' ? vehicle.seats : b.seats;
  if (!seats) throw ApiError.badRequest('Enter the number of free seats', [{ field: 'seats', message: 'Required' }]);
  if (seats > vehicle.seats) throw ApiError.badRequest(`This vehicle has only ${vehicle.seats} passenger seats`, [{ field: 'seats', message: `At most ${vehicle.seats}` }]);
  const per = mode === 'full' ? 'trip' : b.pricePer || 'seat';
  if (vehicle.registration === 'private') {
    if (mode !== 'part') throw ApiError.badRequest('A private car can only share seats, not be hired as a whole taxi', [{ field: 'capacityMode', message: 'Choose seat sharing' }]);
    const cap = privateSeatCap(routeKm(places));
    if (amount === null || amount <= 0) throw ApiError.badRequest('Enter the cost share per seat', [{ field: 'priceAmount', message: `Up to ₹${cap} per seat` }]);
    if (amount > cap) throw ApiError.badRequest(`Private cars can only share costs: at most ₹${cap} per seat on this route`, [{ field: 'priceAmount', message: `At most ₹${cap}` }]);
    return { capacity: { mode, seats, tons: undefined }, price: { amount, negotiable: false, per: 'seat' } };
  }
  return { capacity: { mode, seats, tons: undefined }, price: { amount, negotiable: b.negotiable ?? true, per } };
}

// ---------------- Search (city-to-city, via cities, nearby radius) ----------------
const toRad = (x) => (x * Math.PI) / 180;
function distanceKm([lng1, lat1], [lng2, lat2]) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a));
}

const placeMatches = (place, loc, nearby) =>
  nearby ? distanceKm(place.geo.coordinates, loc.geo.coordinates) <= NEARBY_RADIUS_KM : String(place.location) === String(loc._id);

function placeCond(field, loc, nearby) {
  if (nearby) {
    const within = { $geoWithin: { $centerSphere: [loc.geo.coordinates, NEARBY_RADIUS_KM / EARTH_KM] } };
    return { $or: [{ [`${field}.geo`]: within }, { 'via.geo': within }] };
  }
  return { $or: [{ [`${field}.location`]: loc._id }, { 'via.location': loc._id }] };
}

/** Pickup must come before drop along [from, ...via, to]. */
function routeOrderOk(trip, fromLoc, toLoc, nearby) {
  const seq = [trip.from, ...(trip.via || []), trip.to];
  const i = fromLoc ? seq.findIndex((p) => placeMatches(p, fromLoc, nearby)) : 0;
  if (i === -1) return false;
  if (fromLoc && i === seq.length - 1) return false; // can't pick up at final destination
  if (!toLoc) return true;
  for (let j = seq.length - 1; j > i; j--) if (placeMatches(seq[j], toLoc, nearby)) return true;
  return false;
}

export async function searchTrips({ from, to, date, flex, kind, type, seats, nearby, page, limit }, viewer) {
  const [fromLoc, toLoc] = await Promise.all([from ? Location.findById(from).lean() : null, to ? Location.findById(to).lean() : null]);
  if ((from && !fromLoc) || (to && !toLoc)) throw ApiError.badRequest('Unknown city');

  const now = new Date();
  const and = [{ status: 'open', hidden: false, expiresAt: { $gt: now } }, VERIFIED_IF_PASSENGER];
  if (fromLoc) and.push(placeCond('from', fromLoc, nearby));
  if (toLoc) and.push(placeCond('to', toLoc, nearby));
  if (kind) and.push(kind === 'goods' ? { kind: { $ne: 'passenger' } } : { kind });
  if (type) and.push({ vehicleType: type });
  if (seats) and.push({ kind: 'passenger', 'capacity.seats': { $gte: seats } });
  let target = null;
  if (date) {
    target = dateOnly(date).getTime();
    and.push({ departDate: { $gte: new Date(target - (flex + 3) * DAY_MS), $lte: new Date(target + (flex + 3) * DAY_MS) } });
  }

  const candidates = await Trip.find({ $and: and }).sort({ departDate: 1 }).limit(300).populate('driver', 'name rating createdAt phoneVerifiedAt status').lean();

  const results = candidates
    .filter((t) => t.driver && t.driver.status === 'active')
    .filter((t) => routeOrderOk(t, fromLoc, toLoc, nearby))
    .filter((t) => {
      if (target === null) return true;
      const d = t.departDate.getTime();
      return d - t.flexDays * DAY_MS <= target + flex * DAY_MS && d + t.flexDays * DAY_MS >= target - flex * DAY_MS;
    })
    .sort((a, b) =>
      Number(b.vehicleVerified) - Number(a.vehicleVerified) ||
      (target !== null ? Math.abs(a.departDate - target) - Math.abs(b.departDate - target) : a.departDate - b.departDate) ||
      (b.driver.rating?.avg || 0) - (a.driver.rating?.avg || 0)
    );

  SearchLog.create({ from: fromLoc?.name.en, to: toLoc?.name.en, date, results: results.length, user: viewer?._id }).catch(() => {});

  const start = (page - 1) * limit;
  return { total: results.length, page, limit, nearbyRadiusKm: NEARBY_RADIUS_KM, items: results.slice(start, start + limit).map((t) => toTripDto(t, viewer)) };
}

export async function latestTrips(limit, viewer, kind) {
  const kindCond = kind ? (kind === 'goods' ? { kind: { $ne: 'passenger' } } : { kind }) : {};
  const rows = await Trip.find({ status: 'open', hidden: false, expiresAt: { $gt: new Date() }, ...kindCond, ...VERIFIED_IF_PASSENGER })
    .sort({ vehicleVerified: -1, departDate: 1 })
    .limit(limit)
    .populate('driver', 'name rating createdAt phoneVerifiedAt')
    .lean();
  return rows.map((t) => toTripDto(t, viewer));
}

// ---------------- Contact (number reveal) ----------------
const MAX_NEW_CONTACTS_PER_DAY = 20;

export async function contactDriver(trip, customer, channel) {
  if (String(trip.driver._id) === String(customer._id)) throw ApiError.badRequest('This is your own trip');
  if (trip.status !== 'open' || trip.hidden || trip.expiresAt < new Date()) throw ApiError.conflict('This trip is no longer available', 'TRIP_CLOSED');
  if (trip.driver.status !== 'active' || !trip.driver.phone) throw ApiError.conflict('This driver cannot be contacted right now', 'DRIVER_UNAVAILABLE');

  let enquiry = await Enquiry.findOne({ trip: trip._id, customer: customer._id });
  if (!enquiry) {
    const recent = await Enquiry.countDocuments({ customer: customer._id, createdAt: { $gt: new Date(Date.now() - DAY_MS) } });
    if (recent >= MAX_NEW_CONTACTS_PER_DAY) throw ApiError.tooMany(`You can contact up to ${MAX_NEW_CONTACTS_PER_DAY} drivers per day`);
    enquiry = await Enquiry.create({ trip: trip._id, customer: customer._id, driver: trip.driver._id, channel });
    await Trip.updateOne({ _id: trip._id }, { $inc: { 'stats.enquiries': 1 } });

    const lang = trip.driver.language || 'en';
    sendMailSafe({
      to: trip.driver.email,
      ...templates.enquiryReceived(lang, { customerName: customer.name, customerPhone: customer.phone, route: routeLabel(trip, lang), date: dateLabel(trip.departDate, lang), tripId: trip._id }),
    });
  }

  const digits = trip.driver.phone.replace(/\D/g, '');
  const msg = customer.language === 'hi'
    ? `नमस्ते ${trip.driver.name}, मैंने KhaliGaadi पर आपकी ${routeLabel(trip, 'hi')} (${dateLabel(trip.departDate, 'hi')}) ट्रिप देखी। ${trip.kind === 'passenger' ? 'क्या सीट उपलब्ध है?' : 'क्या जगह उपलब्ध है?'}`
    : `Hi ${trip.driver.name}, I saw your KhaliGaadi trip ${routeLabel(trip)} on ${dateLabel(trip.departDate)}. ${trip.kind === 'passenger' ? 'Is a seat available?' : 'Is space available?'}`;
  return {
    enquiryId: enquiry._id,
    driverName: trip.driver.name,
    phone: trip.driver.phone,
    telUrl: `tel:${trip.driver.phone}`,
    whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`,
    vehicleNumber: trip.vehicleNumber,
  };
}

// ---------------- Load-request alerts ----------------
export async function notifyLoadRequests(trip) {
  if (trip.kind === 'passenger') return 0; // load requests are for goods
  const seq = [trip.from, ...trip.via, trip.to];
  const ids = seq.map((p) => p.location);
  const start = new Date(trip.departDate.getTime() - trip.flexDays * DAY_MS);
  const end = new Date(trip.departDate.getTime() + trip.flexDays * DAY_MS);

  const requests = await LoadRequest.find({
    active: true,
    customer: { $ne: trip.driver },
    'from.location': { $in: ids },
    'to.location': { $in: ids },
    dateFrom: { $lte: end },
    dateTo: { $gte: start },
    $or: [{ vehicleTypes: { $size: 0 } }, { vehicleTypes: trip.vehicleType }],
  }).populate('customer', 'email language status');

  const idx = (loc) => ids.findIndex((id) => String(id) === String(loc));
  for (const lr of requests) {
    if (!lr.customer || lr.customer.status !== 'active') continue;
    if (idx(lr.from.location) >= idx(lr.to.location)) continue;
    const lang = lr.customer.language;
    sendMailSafe({ to: lr.customer.email, ...templates.loadMatch(lang, { route: routeLabel(trip, lang), date: dateLabel(trip.departDate, lang), tripId: trip._id }) });
    lr.notifiedCount += 1;
    lr.lastNotifiedAt = new Date();
    if (lr.notifiedCount >= 50) lr.active = false;
    await lr.save();
  }
  return requests.length;
}

export { routeLabel, dateLabel };
