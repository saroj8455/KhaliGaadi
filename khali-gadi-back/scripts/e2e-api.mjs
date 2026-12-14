import fs from 'node:fs';
const [,, LOG, BACK] = process.argv;
const B = 'http://localhost:5001/api/v1';
const jar = {};
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };
async function call(method, path, { body, token, who = 'a', form } = {}) {
  const h = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (jar[who]) h.Cookie = jar[who];
  if (body) h['Content-Type'] = 'application/json';
  const r = await fetch(B + path, { method, headers: h, body: form ?? (body && JSON.stringify(body)) });
  const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  return { s: r.status, j };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function login(email, who) {
  let r = await call('POST', '/auth/otp/request', { body: { email }, who });
  ok(r.s === 200, `otp request ${email} → ${r.s}`);
  await sleep(300);
  const m = [...fs.readFileSync(LOG, 'utf8').matchAll(new RegExp(`OTP for ${email.replace(/\./g, '\\.')}: (\\d{6})`, 'g'))].pop();
  r = await call('POST', '/auth/otp/verify', { body: { email, code: m[1] === '000000' ? '111111' : '000000' }, who });
  ok(r.s === 400 && r.j.code === 'OTP_INVALID', `wrong code rejected → ${r.s} ${r.j.message}`);
  r = await call('POST', '/auth/otp/verify', { body: { email, code: m[1] }, who });
  ok(r.s === 200 && r.j.data.accessToken && jar[who], `verify → token + refresh cookie`);
  return r.j.data.accessToken;
}

let r = await call('GET', '/meta'); ok(r.s === 200 && r.j.data.vehicleTypes.length === 6, 'meta');
r = await call('GET', '/locations?q=pu'); ok(r.j.data[0]?.name === 'Pune', `locations?q=pu → ${r.j.data.map((l) => l.name).join(',')}`);
r = await call('GET', '/locations?q=मुं'); ok(r.j.data[0]?.name === 'Mumbai', 'Hindi city search');
const city = async (n) => (await call('GET', `/locations?q=${encodeURIComponent(n)}`)).j.data.find((l) => l.name === n).id;
const [mumbai, pune, surat, ahmedabad, navi, lonavala] = await Promise.all(['Mumbai', 'Pune', 'Surat', 'Ahmedabad', 'Navi Mumbai', 'Lonavala'].map(city));

r = await call('POST', '/auth/otp/request', { body: { email: 'not-an-email' } }); ok(r.s === 400, 'invalid email → 400');
const A = await login('tester.a@test.khaligaadi.local', 'a');
r = await call('POST', '/auth/otp/request', { body: { email: 'tester.a@test.khaligaadi.local' }, who: 'x' }); ok(r.s === 200, 'request again after login (new doc) ok');
r = await call('POST', '/auth/otp/request', { body: { email: 'tester.a@test.khaligaadi.local' }, who: 'x' }); ok(r.s === 429 && r.j.code === 'OTP_COOLDOWN', `resend cooldown → ${r.s}`);

r = await call('GET', '/users/me', { token: A }); ok(r.s === 200 && r.j.data.profileComplete === false, 'me: profile incomplete');
r = await call('GET', '/trips/search?from=' + pune + '&to=' + mumbai); ok(r.s === 200 && r.j.data.total > 0, `search Pune→Mumbai: ${r.j.data.total} results`);
const trip = r.j.data.items[0];
ok(!JSON.stringify(r.j).includes('+91'), 'no phone numbers in search response');
ok(/••/.test(trip.vehicleNumber), `plate masked publicly: ${trip.vehicleNumber}`);
r = await call('GET', `/trips/search?from=${mumbai}&to=${surat}`); ok(r.j.data.total > 0 && r.j.data.items.every((t) => t.from.name === 'Mumbai'), `via-city match Mumbai→Surat: ${r.j.data.total} (${r.j.data.items[0]?.from.name}→${r.j.data.items[0]?.to.name})`);
r = await call('GET', `/trips/search?from=${surat}&to=${mumbai}`); ok(r.j.data.items.every((t) => t.from.name === 'Ahmedabad' || t.from.name === 'Surat'), `route order respected Surat→Mumbai: ${r.j.data.total}`);
r = await call('GET', `/trips/search?from=${pune}&to=${navi}`); const exact = r.j.data.total;
r = await call('GET', `/trips/search?from=${pune}&to=${navi}&nearby=true`); ok(r.j.data.total > exact, `nearby radius: exact ${exact} vs nearby ${r.j.data.total}`);
r = await call('GET', `/trips/search?from=${pune}`); ok(r.s === 200, `from-only search: ${r.j.data.total}`);
r = await call('GET', `/trips/search`); ok(r.s === 400, 'search without cities → 400');

r = await call('POST', `/trips/${trip.id}/contact`, { body: { channel: 'call' } }); ok(r.s === 401, 'contact anonymous → 401');
r = await call('POST', `/trips/${trip.id}/contact`, { token: A, body: { channel: 'call' } }); ok(r.s === 409 && r.j.code === 'PROFILE_INCOMPLETE', 'contact w/o profile → PROFILE_INCOMPLETE');
r = await call('PATCH', '/users/me', { token: A, body: { phone: '12345' } }); ok(r.s === 400, 'invalid phone rejected');
r = await call('PATCH', '/users/me', { token: A, body: { name: 'Tester A', phone: '98765 43210', language: 'hi', homeCity: pune } }); ok(r.s === 200 && r.j.data.phone === '+919876543210' && r.j.data.profileComplete, `profile saved phone=${r.j.data.phone}`);
r = await call('POST', `/trips/${trip.id}/contact`, { token: A, body: { channel: 'whatsapp' } }); ok(r.s === 200 && r.j.data.phone.startsWith('+91') && r.j.data.whatsappUrl.startsWith('https://wa.me/'), `contact → ${r.j.data.driverName} ${r.j.data.phone}`);
r = await call('GET', `/trips/${trip.id}`, { token: A }); ok(r.s === 200 && r.j.data.stats === undefined, 'trip detail (non-owner, no stats)');
r = await call('GET', '/enquiries?as=customer', { token: A }); const enq = r.j.data[0]; ok(enq?.counterpart?.phone, 'my enquiries shows driver phone');
r = await call('PATCH', `/enquiries/${enq.id}/outcome`, { token: A, body: { outcome: 'matched' } }); ok(r.s === 200, 'outcome matched');
r = await call('POST', '/reviews', { token: A, body: { enquiryId: enq.id, rating: 5, text: 'Bahut badhiya' } }); ok(r.s === 201, 'review created');
r = await call('POST', '/reviews', { token: A, body: { enquiryId: enq.id, rating: 4 } }); ok(r.s === 409, 'duplicate review → 409');
r = await call('GET', `/users/${trip.driver.id}`); ok(r.j.data.reviews.length >= 1 && !r.j.data.phone && !r.j.data.email, `public profile: rating ${r.j.data.rating.avg} (${r.j.data.rating.count}), no phone/email`);

// Customer B sets an alert, driver A posts matching trip
const Bt = await login('tester.b@test.khaligaadi.local', 'b');
await call('PATCH', '/users/me', { token: Bt, body: { name: 'Tester B', phone: '9123456780' } });
const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
r = await call('POST', '/load-requests', { token: Bt, body: { fromId: lonavala, toId: mumbai, dateFrom: d(1), dateTo: d(10) } }); ok(r.s === 201, 'load request (alert) created');

r = await call('POST', '/vehicles', { token: A, body: { number: 'mh-12 xy 9876', type: 'tempo', capacityTons: 2 } }); ok(r.s === 201 && r.j.data.number === 'MH12XY9876', `vehicle added ${r.j.data.number}`);
const veh = r.j.data;
r = await call('POST', '/vehicles', { token: A, body: { number: 'MH12XY9876', type: 'tempo', capacityTons: 2 } }); ok(r.s === 409, 'duplicate plate → 409');
r = await call('POST', '/vehicles', { token: A, body: { number: 'HELLO', type: 'tempo', capacityTons: 2 } }); ok(r.s === 400, 'invalid plate → 400');
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
let fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'rc.png');
r = await call('POST', `/vehicles/${veh.id}/rc`, { token: A, form: fd }); ok(r.s === 200 && r.j.data.rc.status === 'pending', 'RC uploaded → pending');
fd = new FormData(); fd.append('file', new Blob([Buffer.from('MZ fake exe')]), 'x.png');
r = await call('POST', `/vehicles/${veh.id}/rc`, { token: A, form: fd }); ok(r.s === 400, 'non-image upload rejected');

r = await call('POST', '/trips', { token: A, body: { vehicleId: veh.id, fromId: pune, toId: mumbai, viaIds: [lonavala], departDate: d(3), flexDays: 1, capacityMode: 'part', capacityTons: 1, priceAmount: 2500, negotiable: true, notes: 'Test trip' } });
ok(r.s === 201 && r.j.data.vehicleNumber === 'MH12XY9876', 'trip posted (owner sees full plate)');
const myTrip = r.j.data;
r = await call('POST', '/trips', { token: A, body: { vehicleId: veh.id, fromId: pune, toId: pune, departDate: d(3) } }); ok(r.s === 400, 'same from/to rejected');
r = await call('POST', '/trips', { token: A, body: { vehicleId: veh.id, fromId: pune, toId: mumbai, departDate: d(-2) } }); ok(r.s === 400, 'past date rejected');
r = await call('PATCH', `/trips/${myTrip.id}`, { token: A, body: { priceAmount: 2000 } }); ok(r.s === 200 && r.j.data.price.amount === 2000 && r.j.data.notes === 'Test trip' && r.j.data.via.length === 1, 'trip edited (other fields kept)');
await sleep(800);
ok(/load-request|Empty vehicle on your route|मार्ग|खाली गाड़ी/.test(fs.readFileSync(LOG, 'utf8')), 'load-request alert mail triggered');
r = await call('POST', `/trips/${myTrip.id}/contact`, { token: A, body: {} }); ok(r.s === 400, 'cannot contact own trip');
r = await call('POST', `/trips/${myTrip.id}/contact`, { token: Bt, body: {} }); ok(r.s === 200 && r.j.data.phone === '+919876543210', 'B contacts A');
r = await call('GET', '/enquiries?as=driver', { token: A }); ok(r.j.data[0]?.counterpart?.phone === '+919123456780', 'A sees B in received enquiries');
r = await call('GET', '/trips/mine', { token: A }); ok(r.j.data.length === 1 && r.j.data[0].stats.enquiries === 1, 'my trips with stats');
r = await call('PATCH', `/trips/${myTrip.id}/status`, { token: A, body: { status: 'filled' } }); ok(r.j.data.status === 'filled', 'mark filled');
r = await call('POST', `/trips/${myTrip.id}/repost`, { token: A, body: { departDate: d(7) } }); ok(r.s === 201 && r.j.data.status === 'open', 'repost');
r = await call('DELETE', `/vehicles/${veh.id}`, { token: A }); ok(r.s === 409, 'cannot delete vehicle with open trip');

r = await call('POST', '/reports', { token: Bt, body: { targetType: 'trip', targetId: trip.id, reason: 'spam', details: 'test' } }); ok(r.s === 201, 'report created');
r = await call('GET', '/admin/summary', { token: A }); ok(r.s === 403, 'admin route forbidden for normal user');

// promote A to admin directly (test only)
const mongoose = (await import(BACK + '/node_modules/mongoose/index.js')).default;
const { env } = await import(BACK + '/src/config/env.js');
await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB_NAME });
await mongoose.connection.db.collection('users').updateOne({ email: 'tester.a@test.khaligaadi.local' }, { $set: { roles: ['user', 'admin'] } });
r = await call('GET', '/admin/summary', { token: A }); ok(r.s === 200 && r.j.data.totals.openTrips > 0, `admin summary: openTrips ${r.j.data.totals.openTrips}, searches7d ${r.j.data.totals.searches7d}, success ${r.j.data.totals.searchSuccessRate7d}%`);
r = await call('GET', '/admin/verifications', { token: A }); ok(r.j.data.some((v) => v.number === 'MH12XY9876'), 'verification queue');
r = await call('PATCH', `/admin/vehicles/${veh.id}/rc`, { token: A, body: { status: 'verified' } }); ok(r.j.data.rc.status === 'verified', 'RC verified');
r = await call('GET', `/trips/mine`, { token: A }); ok(r.j.data.find((t) => t.status === 'open')?.vehicleVerified === true, 'trips now verified');
const rcRes = await fetch(`${B}/vehicles/${veh.id}/rc`, { headers: { Authorization: `Bearer ${A}` } }); ok(rcRes.status === 200 && rcRes.headers.get('content-type') === 'image/png', 'RC file served to owner/admin');
r = await call('GET', `/vehicles/${veh.id}/rc`, { token: Bt }); ok(r.s === 403, 'RC file forbidden for others');
r = await call('GET', '/admin/reports', { token: A }); const rep = r.j.data.find((x) => x.reason === 'spam'); ok(rep, 'reports list');
r = await call('PATCH', `/admin/reports/${rep.id}`, { token: A, body: { status: 'dismissed' } }); ok(r.s === 200, 'report dismissed');
r = await call('GET', '/admin/users?q=tester', { token: A }); ok(r.j.data.length >= 2, 'admin user search');
const bId = r.j.data.find((u) => u.email.startsWith('tester.b')).id;
r = await call('PATCH', `/admin/users/${bId}`, { token: A, body: { status: 'blocked' } }); ok(r.s === 200, 'block B');
r = await call('GET', '/users/me', { token: Bt }); ok(r.s === 403, 'blocked user → 403');
r = await call('POST', '/auth/refresh', { who: 'b' }); ok(r.s === 401, 'blocked user session revoked');
r = await call('PATCH', `/admin/users/${bId}`, { token: A, body: { status: 'active' } }); ok(r.s === 200, 'unblock B');

r = await call('POST', '/auth/refresh', { who: 'a' }); ok(r.s === 200 && r.j.data.accessToken, 'refresh rotates');
r = await call('POST', '/auth/logout', { who: 'a' }); ok(r.s === 200, 'logout');
r = await call('POST', '/auth/refresh', { who: 'a' }); ok(r.s === 401, 'refresh after logout → 401');

// cleanup test users & their data
const db = mongoose.connection.db;
const tu = await db.collection('users').find({ email: /@test\.khaligaadi\.local$/ }).toArray();
const ids = tu.map((u) => u._id);
await Promise.all([db.collection('trips').deleteMany({ driver: { $in: ids } }), db.collection('vehicles').deleteMany({ owner: { $in: ids } }), db.collection('enquiries').deleteMany({ $or: [{ customer: { $in: ids } }, { driver: { $in: ids } }] }), db.collection('reviews').deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] }), db.collection('reports').deleteMany({ reporter: { $in: ids } }), db.collection('loadrequests').deleteMany({ customer: { $in: ids } }), db.collection('sessions').deleteMany({ user: { $in: ids } }), db.collection('otprequests').deleteMany({ target: /@test\.khaligaadi\.local$/ })]);
await db.collection('users').deleteMany({ _id: { $in: ids } });
// recompute demo driver rating changed by the test review
await mongoose.disconnect();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
