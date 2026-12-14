// Mirrors backend DTOs (khali-gadi-back/src/modules/**). Keep in sync when the API changes.
export const GOODS_TYPES = ['mini-truck', 'pickup', 'tempo', 'truck', 'trailer', 'container'] as const;
export const PASSENGER_TYPES = ['hatchback', 'sedan', 'suv', 'van'] as const;
export type GoodsType = (typeof GOODS_TYPES)[number];
export type PassengerType = (typeof PASSENGER_TYPES)[number];
export type VehicleType = GoodsType | PassengerType;
export type VehicleKind = 'goods' | 'passenger';
/** commercial = taxi with permit (yellow plate); private = own car, cost sharing only. */
export type Registration = 'commercial' | 'private';
export const kindOf = (type: VehicleType | string): VehicleKind => ((PASSENGER_TYPES as readonly string[]).includes(type) ? 'passenger' : 'goods');
export type BodyType = 'open' | 'closed' | 'container' | 'refrigerated';
export type TripStatus = 'open' | 'filled' | 'cancelled' | 'expired';
export type RcStatus = 'none' | 'pending' | 'verified' | 'rejected';
export type Outcome = 'unknown' | 'matched' | 'not-matched';
export type ReportReason = 'fraud' | 'spam' | 'wrong-info' | 'abusive' | 'prohibited-goods' | 'other';

export interface ApiResponse<T> { success: boolean; data: T; message?: string; code?: string; details?: { field: string; message: string }[] }

export interface City { id: string; name: string; nameHi: string; state?: string }
export interface Rating { avg: number; count: number }

export interface Me {
  id: string; email: string; name: string; phone: string; phoneVerified: boolean; language: 'en' | 'hi';
  homeCity: { _id: string; name: { en: string; hi: string }; state: string } | string | null;
  roles: ('user' | 'admin')[]; rating: Rating; profileComplete: boolean; createdAt: string;
}

export interface PublicUser { id: string; name: string; rating: Rating; memberSince: string; phoneVerified: boolean }
export interface PublicProfile extends PublicUser {
  verifiedVehicles: number; tripsPosted: number;
  reviews: { id: string; rating: number; text: string; from: string; createdAt: string }[];
}

/** Guided photo tour slots, in display order. */
export const PHOTO_SLOTS = ['front', 'side', 'back', 'cargo', 'cabin'] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];
export type PhotoStatus = 'pending' | 'approved' | 'rejected';
export interface VehiclePhoto { slot: PhotoSlot; status: PhotoStatus; note: string; uploadedAt: string }
/** Public (approved) photo on a trip. url/thumb are relative to the API base. */
export interface TripPhoto { slot: PhotoSlot; url: string; thumb: string }
export interface VehicleModel {
  id: string; make: string; model: string; name: string; kind: VehicleKind; type: VehicleType;
  capacityTons: number | null; bodyType: BodyType | null; seats: number | null;
}

export interface Vehicle {
  id: string; number: string; kind: VehicleKind; type: VehicleType; capacityTons: number | null; seats: number | null;
  registration: Registration; bodyType: BodyType;
  model: { id: string | null; name: string } | null; photos: VehiclePhoto[];
  rc: { status: RcStatus; note: string; hasFile: boolean }; active: boolean; createdAt: string;
}

export interface Trip {
  id: string; from: City; to: City; via: City[]; departDate: string; flexDays: number;
  capacity: { mode: 'full' | 'part'; tons?: number; seats?: number };
  price: { amount: number | null; negotiable: boolean; per?: 'trip' | 'seat' };
  notes: string; status: TripStatus; kind: VehicleKind; vehicleType: VehicleType; vehicleRegistration: Registration; vehicleNumber: string; vehicleId?: string; vehicleVerified: boolean;
  vehicleModel: string; vehiclePhotos: TripPhoto[];
  driver: PublicUser; isOwner: boolean; stats?: { views: number; enquiries: number }; hidden?: boolean; createdAt: string;
}

export interface SearchResult { total: number; page: number; limit: number; nearbyRadiusKm: number; items: Trip[] }
export interface SearchParams { from?: string; to?: string; date?: string; flex?: number; type?: VehicleType | ''; kind?: VehicleKind | ''; seats?: number | null; nearby?: boolean; page?: number }

export interface ContactInfo { enquiryId: string; driverName: string; phone: string; telUrl: string; whatsappUrl: string; vehicleNumber: string }

export interface Enquiry {
  id: string;
  trip: { id: string; from: string; fromHi: string; to: string; toHi: string; departDate: string; status: TripStatus; vehicleType: VehicleType } | null;
  counterpart: { id: string; name: string; phone: string; rating: Rating } | null;
  channel: 'call' | 'whatsapp'; outcome: Outcome; canReview: boolean; createdAt: string;
}

export interface LoadRequest {
  id: string; from: City; to: City; dateFrom: string; dateTo: string; vehicleTypes: VehicleType[];
  active: boolean; notifiedCount: number; createdAt: string;
}

export interface Meta {
  appName: string; supportEmail: string | null; vehicleTypes: VehicleType[]; goodsTypes: GoodsType[]; passengerTypes: PassengerType[];
  registrations: Registration[]; privateRatePerKm: number; bodyTypes: BodyType[]; reportReasons: ReportReason[]; nearbyRadiusKm: number }

export interface TripInput {
  vehicleId: string; fromId: string; toId: string; viaIds: string[]; departDate: string; flexDays: number;
  capacityMode: 'full' | 'part'; capacityTons?: number | null; seats?: number | null; priceAmount?: number | null;
  pricePer?: 'trip' | 'seat'; negotiable: boolean; notes: string;
}
/** GET /trips/fare-cap: private-car cost-sharing cap for a route. */
export interface FareCap { km: number; maxPerSeat: number; ratePerKm: number }

// ---- Admin ----
export interface AdminSummary {
  generatedAt: string;
  totals: { users: number; newUsers7d: number; openTrips: number; enquiries: number; enquiries7d: number; matched: number; searches7d: number; searchSuccessRate7d: number; pendingVerifications: number; pendingPhotos: number; openReports: number; activeAlerts: number };
  tripsByStatus: Record<TripStatus, number>;
  openTripsByType: Record<VehicleType, number>;
  topRoutes: { from: string; to: string; count: number }[];
  topSearches: { from: string | null; to: string | null; count: number; empty: number }[];
  recentTrips: { id: string; from: string; to: string; departDate: string; status: TripStatus; vehicleType: VehicleType; driver: string; hidden: boolean }[];
}
export interface AdminVerification extends Vehicle { submittedAt: string; owner: { id: string; name: string; email: string; phone: string } }
export interface AdminPhoto { vehicleId: string; number: string; type: VehicleType; model: string; slot: PhotoSlot; uploadedAt: string; owner: { id: string; name: string; email: string } | null }
export interface UnlistedModel { name: string; type: VehicleType; count: number }
export interface AdminReport {
  id: string; reason: ReportReason; details: string; status: 'open' | 'actioned' | 'dismissed'; actionNote: string; createdAt: string;
  targetType: 'user' | 'trip'; targetId: string; reporter: { name: string; email: string } | null;
  trip?: { id: string; route: string; hidden: boolean; status: TripStatus }; user?: { id: string; name: string; email: string; status: string };
}
export interface AdminUser { id: string; name: string; email: string; phone: string; roles: string[]; status: 'active' | 'blocked'; rating: Rating; isDemo: boolean; createdAt: string; lastLoginAt?: string }

/** Body for POST/PATCH /vehicles: a catalogue modelId, or modelName typed by the owner ('' clears it). */
export interface VehicleInput {
  number: string; type: VehicleType; capacityTons?: number | null; seats?: number | null; registration?: Registration; bodyType: BodyType;
  modelId?: string | null; modelName?: string;
}
