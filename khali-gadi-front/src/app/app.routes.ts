import { Routes } from '@angular/router';
import { adminGuard, authGuard, profileGuard } from './core/guards';

const T = (s: string) => `${s} | KhaliGaadi`;

export const routes: Routes = [
  { path: '', title: 'KhaliGaadi: Empty vehicles on your route | खाली गाड़ी', loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent) },
  { path: 'search', title: T('Find vehicles'), loadComponent: () => import('./features/search/search.component').then((m) => m.SearchComponent) },
  { path: 'trips/:id', title: T('Trip'), loadComponent: () => import('./features/trip-detail/trip-detail.component').then((m) => m.TripDetailComponent) },
  { path: 'u/:id', title: T('Profile'), loadComponent: () => import('./features/public-profile/public-profile.component').then((m) => m.PublicProfileComponent) },
  { path: 'login', title: T('Log in'), loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent) },
  { path: 'profile', title: T('Your profile'), canActivate: [authGuard], loadComponent: () => import('./features/profile/profile.component').then((m) => m.ProfileComponent) },
  { path: 'post', title: T('Post a trip'), canActivate: [profileGuard], loadComponent: () => import('./features/post-trip/post-trip.component').then((m) => m.PostTripComponent) },
  { path: 'my/trips', title: T('My trips'), canActivate: [authGuard], loadComponent: () => import('./features/my-trips/my-trips.component').then((m) => m.MyTripsComponent) },
  { path: 'my/vehicles', title: T('My vehicles'), canActivate: [authGuard], loadComponent: () => import('./features/vehicles/vehicles.component').then((m) => m.VehiclesComponent) },
  { path: 'my/enquiries', title: T('Enquiries'), canActivate: [authGuard], loadComponent: () => import('./features/enquiries/enquiries.component').then((m) => m.EnquiriesComponent) },
  { path: 'my/alerts', title: T('Route alerts'), canActivate: [authGuard], loadComponent: () => import('./features/alerts/alerts.component').then((m) => m.AlertsComponent) },
  { path: 'admin', title: T('Admin'), canActivate: [adminGuard], loadComponent: () => import('./features/admin/admin.component').then((m) => m.AdminComponent) },
  { path: 'legal/:page', title: T('Legal'), loadComponent: () => import('./features/legal/legal.component').then((m) => m.LegalComponent) },
  { path: '**', redirectTo: '' },
];
