import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { REQUEST_TIMEOUT } from './loading.service';
import { environment } from '../../../environments/environment';
import {
  AdminReport, AdminSummary, AdminUser, AdminVerification, ApiResponse, City, ContactInfo, Enquiry, LoadRequest, Me, Meta,
  PublicProfile, ReportReason, SearchParams, SearchResult, Trip, TripInput, TripStatus, Vehicle, VehicleType,
} from '../models';

/** All HTTP calls to the KhaliGaadi API live here. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  private meta$?: Observable<Meta>;
  /** File upload/download: allow 2 minutes on slow mobile networks. */
  private get slow() { return new HttpContext().set(REQUEST_TIMEOUT, 120_000); }

  private get<T>(path: string, params?: Record<string, unknown>): Observable<T> {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    return this.http.get<ApiResponse<T>>(this.base + path, { params: p }).pipe(map((r) => r.data));
  }
  private send<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Observable<T> {
    return this.http.request<ApiResponse<T>>(method, this.base + path, { body }).pipe(map((r) => r.data));
  }

  // ---- Meta & locations ----
  meta(): Observable<Meta> {
    return (this.meta$ ??= this.get<Meta>('/meta').pipe(shareReplay(1)));
  }
  cities(q: string): Observable<City[]> { return this.get('/locations', { q, limit: 8 }); }
  city(id: string): Observable<City> { return this.get(`/locations/${id}`); }

  // ---- Me & users ----
  me(): Observable<Me> { return this.get('/users/me'); }
  updateMe(body: Partial<{ name: string; phone: string; language: 'en' | 'hi'; homeCity: string | null }>): Observable<Me> { return this.send('PATCH', '/users/me', body); }
  logoutAll(): Observable<unknown> { return this.send('POST', '/users/me/logout-all'); }
  publicProfile(id: string): Observable<PublicProfile> { return this.get(`/users/${id}`); }

  // ---- Vehicles ----
  vehicles(): Observable<Vehicle[]> { return this.get('/vehicles'); }
  addVehicle(body: Partial<Vehicle>): Observable<Vehicle> { return this.send('POST', '/vehicles', body); }
  updateVehicle(id: string, body: Partial<Vehicle>): Observable<Vehicle> { return this.send('PATCH', `/vehicles/${id}`, body); }
  deleteVehicle(id: string): Observable<unknown> { return this.send('DELETE', `/vehicles/${id}`); }
  uploadRc(id: string, file: File): Observable<Vehicle> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<ApiResponse<Vehicle>>(`${this.base}/vehicles/${id}/rc`, fd, { context: this.slow }).pipe(map((r) => r.data));
  }
  rcFile(id: string): Observable<Blob> { return this.http.get(`${this.base}/vehicles/${id}/rc`, { responseType: 'blob', context: this.slow }); }

  // ---- Trips ----
  search(p: SearchParams): Observable<SearchResult> { return this.get('/trips/search', { ...p, nearby: p.nearby ? 'true' : undefined }); }
  latest(limit = 6): Observable<Trip[]> { return this.get('/trips/latest', { limit }); }
  trip(id: string): Observable<Trip> { return this.get(`/trips/${id}`); }
  myTrips(): Observable<Trip[]> { return this.get('/trips/mine'); }
  createTrip(body: TripInput): Observable<Trip> { return this.send('POST', '/trips', body); }
  updateTrip(id: string, body: Partial<TripInput>): Observable<Trip> { return this.send('PATCH', `/trips/${id}`, body); }
  setTripStatus(id: string, status: Exclude<TripStatus, 'expired'>): Observable<Trip> { return this.send('PATCH', `/trips/${id}/status`, { status }); }
  repost(id: string, departDate: string): Observable<Trip> { return this.send('POST', `/trips/${id}/repost`, { departDate }); }
  contact(id: string, channel: 'call' | 'whatsapp' = 'call'): Observable<ContactInfo> { return this.send('POST', `/trips/${id}/contact`, { channel }); }

  // ---- Enquiries, reviews, reports ----
  enquiries(as: 'customer' | 'driver'): Observable<Enquiry[]> { return this.get('/enquiries', { as }); }
  setOutcome(id: string, outcome: 'matched' | 'not-matched'): Observable<unknown> { return this.send('PATCH', `/enquiries/${id}/outcome`, { outcome }); }
  review(enquiryId: string, rating: number, text: string): Observable<unknown> { return this.send('POST', '/reviews', { enquiryId, rating, text }); }
  report(targetType: 'user' | 'trip', targetId: string, reason: ReportReason, details: string): Observable<unknown> {
    return this.send('POST', '/reports', { targetType, targetId, reason, details });
  }

  // ---- Load requests (route alerts) ----
  loadRequests(): Observable<LoadRequest[]> { return this.get('/load-requests'); }
  createLoadRequest(body: { fromId: string; toId: string; dateFrom: string; dateTo: string; vehicleTypes: VehicleType[] }): Observable<LoadRequest> {
    return this.send('POST', '/load-requests', body);
  }
  toggleLoadRequest(id: string, active: boolean): Observable<LoadRequest> { return this.send('PATCH', `/load-requests/${id}`, { active }); }
  deleteLoadRequest(id: string): Observable<unknown> { return this.send('DELETE', `/load-requests/${id}`); }

  // ---- Admin ----
  adminSummary(): Observable<AdminSummary> { return this.get('/admin/summary'); }
  adminVerifications(): Observable<AdminVerification[]> { return this.get('/admin/verifications'); }
  adminVerify(id: string, status: 'verified' | 'rejected', note = ''): Observable<Vehicle> { return this.send('PATCH', `/admin/vehicles/${id}/rc`, { status, note }); }
  adminReports(status: 'open' | 'actioned' | 'dismissed'): Observable<AdminReport[]> { return this.get('/admin/reports', { status }); }
  adminActReport(id: string, body: { status: 'actioned' | 'dismissed'; action: 'none' | 'hide-trip' | 'block-user'; note?: string }): Observable<unknown> {
    return this.send('PATCH', `/admin/reports/${id}`, body);
  }
  adminUsers(q: string, status?: 'active' | 'blocked'): Observable<AdminUser[]> { return this.get('/admin/users', { q, status }); }
  adminSetUserStatus(id: string, status: 'active' | 'blocked'): Observable<unknown> { return this.send('PATCH', `/admin/users/${id}`, { status }); }
  adminHideTrip(id: string, hidden: boolean): Observable<unknown> { return this.send('PATCH', `/admin/trips/${id}`, { hidden }); }
}
