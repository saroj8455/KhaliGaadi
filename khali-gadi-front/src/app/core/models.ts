// Mirrors backend DTOs (khali-gadi-back/src/modules/**). Keep in sync when the API changes.
export type VehicleType = 'mini-truck' | 'pickup' | 'tempo' | 'truck' | 'trailer' | 'container';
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

export interface Vehicle {
  id: string; number: string; type: VehicleType; capacityTons: number; bodyType: BodyType;
  rc: { status: RcStatus; note: string; hasFile: boolean }; active: boolean; createdAt: string;
}

export interface Trip {
  id: string; from: City; to: City; via: City[]; departDate: string; flexDays: number;
  capacity: { mode: 'full' | 'part'; tons?: number }; price: { amount: number | null; negotiable: boolean };
  notes: string; status: TripStatus; vehicleType: VehicleType; vehicleNumber: string; vehicleId?: string; vehicleVerified: boolean;
  driver: PublicUser; isOwner: boolean; stats?: { views: number; enquiries: number }; hidden?: boolean; createdAt: string;
}

export interface SearchResult { total: number; page: number; limit: number; nearbyRadiusKm: number; items: Trip[] }
export interface SearchParams { from?: string; to?: string; date?: string; flex?: number; type?: VehicleType | ''; nearby?: boolean; page?: number }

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

export interface Meta { appName: string; supportEmail: string | null; vehicleTypes: VehicleType[]; bodyTypes: BodyType[]; reportReasons: ReportReason[]; nearbyRadiusKm: number }

export interface TripInput {
  vehicleId: string; fromId: string; toId: string; viaIds: string[]; departDate: string; flexDays: number;
  capacityMode: 'full' | 'part'; capacityTons?: number | null; priceAmount?: number | null; negotiable: boolean; notes: string;
}

// ---- Admin ----
export interface AdminSummary {
  generatedAt: string;
  totals: { users: number; newUsers7d: number; openTrips: number; enquiries: number; enquiries7d: number; matched: number; searches7d: number; searchSuccessRate7d: number; pendingVerifications: number; openReports: number; activeAlerts: number };
  tripsByStatus: Record<TripStatus, number>;
  openTripsByType: Record<VehicleType, number>;
  topRoutes: { from: string; to: string; count: number }[];
  topSearches: { from: string | null; to: string | null; count: number; empty: number }[];
  recentTrips: { id: string; from: string; to: string; departDate: string; status: TripStatus; vehicleType: VehicleType; driver: string; hidden: boolean }[];
}
export interface AdminVerification extends Vehicle { submittedAt: string; owner: { id: string; name: string; email: string; phone: string } }
export interface AdminReport {
  id: string; reason: ReportReason; details: string; status: 'open' | 'actioned' | 'dismissed'; actionNote: string; createdAt: string;
  targetType: 'user' | 'trip'; targetId: string; reporter: { name: string; email: string } | null;
  trip?: { id: string; route: string; hidden: boolean; status: TripStatus }; user?: { id: string; name: string; email: string; status: string };
}
export interface AdminUser { id: string; name: string; email: string; phone: string; roles: string[]; status: 'active' | 'blocked'; rating: Rating; isDemo: boolean; createdAt: string; lastLoginAt?: string }
