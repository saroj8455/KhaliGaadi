import { Component, Input, OnChanges, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { ContactInfo, Trip } from '../../core/models';
import { VEHICLE_ICONS, WHATSAPP_SHARE } from '../../core/util';
import { StarsComponent } from '../../shared/stars.component';
import { ConfirmDialogComponent, ReportDialogComponent } from '../../shared/dialogs';
import { VehicleArtComponent } from '../../shared/vehicle-art.component';
import { PhotoViewerComponent } from '../../shared/photo-viewer.component';

@Component({
  selector: 'app-trip-detail',
  standalone: true,
  imports: [RouterLink, ...MATERIAL, TPipe, StarsComponent, VehicleArtComponent],
  template: `
    <div class="container-xl kg-page">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (notFound()) {
        <div class="kg-card kg-empty"><span class="material-icons">search_off</span><h1 class="kg-section-title mt-2">{{ 'trip.notFound' | t }}</h1>
          <a mat-flat-button color="primary" routerLink="/search">{{ 'nav.find' | t }}</a></div>
      }
      @if (trip(); as t) {
        <a mat-button routerLink="/search" class="mb-2 ms-n2"><mat-icon>arrow_back</mat-icon>{{ 'common.back' | t }}</a>
        <div class="row g-4">
          <div class="col-12 col-lg-7">
            <div class="kg-card kg-card-pad">
              <!-- Vehicle photo tour (approved photos only), or an illustration of the type -->
              <div class="gallery mb-3">
                @if (t.vehiclePhotos.length) {
                  <button type="button" class="main" (click)="openViewer(active())" [attr.aria-label]="'photos.openFull' | t">
                    <img [src]="media(t.vehiclePhotos[active()].url)" [alt]="(t.vehicleModel || ('vt.' + t.vehicleType | t)) + ' · ' + ('photos.slot.' + t.vehiclePhotos[active()].slot | t)" />
                    <span class="chip">{{ 'photos.slot.' + t.vehiclePhotos[active()].slot | t }} · {{ active() + 1 }}/{{ t.vehiclePhotos.length }}</span>
                    <span class="material-icons expand">fullscreen</span>
                  </button>
                  @if (t.vehiclePhotos.length > 1) {
                    <div class="thumbs">
                      @for (p of t.vehiclePhotos; track p.slot; let i = $index) {
                        <button type="button" class="th" [class.on]="i === active()" (click)="active.set(i)" [attr.aria-label]="'photos.slot.' + p.slot | t">
                          <img [src]="media(p.thumb)" alt="" loading="lazy" />
                        </button>
                      }
                    </div>
                  }
                  <div class="kg-xs kg-muted mt-2 d-flex align-items-center gap-1"><span class="material-icons" style="font-size:15px">verified_user</span>{{ 'photos.reviewed' | t }}</div>
                } @else {
                  <div class="art">
                    <kg-vehicle-art [type]="t.vehicleType" [label]="t.vehicleModel || ('vt.' + t.vehicleType | t)" />
                    <span class="kg-xs kg-muted">{{ 'photos.none' | t }}</span>
                  </div>
                }
              </div>
              <div class="d-flex flex-wrap gap-2 mb-3">
                <span class="kg-pill saffron"><span class="material-icons">event</span>{{ i18n.date(t.departDate, { weekday: 'long', day: 'numeric', month: 'long' }) }}</span>
                @if (t.flexDays) { <span class="kg-pill">{{ 'trip.flex' | t: { n: t.flexDays } }}</span> }
                @if (t.kind === 'passenger') {
                  <span class="kg-pill" [class.saffron]="t.vehicleRegistration === 'private'"><span class="material-icons">{{ t.vehicleRegistration === 'private' ? 'volunteer_activism' : 'local_taxi' }}</span>{{ 'reg.' + t.vehicleRegistration | t }}</span>
                }
                @if (t.vehicleVerified) { <span class="kg-pill success"><span class="material-icons">verified</span>{{ 'trip.verifiedVehicle' | t }}</span> }
                @if (t.status !== 'open') { <span class="kg-pill danger">{{ 'status.' + t.status | t }}</span> }
                @if (t.hidden) { <span class="kg-pill danger">{{ 'status.hidden' | t }}</span> }
              </div>

              <div class="timeline mb-4">
                <div class="stop"><span class="dot start"></span><div><div class="kg-xs kg-muted text-uppercase fw-semibold">{{ 'home.from' | t }}</div><div class="kg-route fs-4">{{ i18n.city(t.from) }}</div><div class="kg-muted kg-small">{{ t.from.state }}</div></div></div>
                @for (v of t.via; track v.id) {
                  <div class="stop"><span class="dot via"></span><div><div class="fw-semibold">{{ i18n.city(v) }}</div><div class="kg-xs kg-muted">{{ 'trip.via' | t }}</div></div></div>
                }
                <div class="stop"><span class="dot end"></span><div><div class="kg-xs kg-muted text-uppercase fw-semibold">{{ 'home.to' | t }}</div><div class="kg-route fs-4">{{ i18n.city(t.to) }}</div><div class="kg-muted kg-small">{{ t.to.state }}</div></div></div>
              </div>

              <div class="row g-3">
                <div class="col-6 col-md-4"><div class="fact"><span class="material-icons">{{ icons[t.vehicleType] }}</span><div><div class="label">{{ 'trip.vehicle' | t }}</div><div class="val">{{ t.vehicleModel || ('vt.' + t.vehicleType | t) }}</div>@if (t.vehicleModel) {<div class="kg-xs kg-muted">{{ 'vt.' + t.vehicleType | t }}</div>}<div class="kg-xs kg-muted">{{ contact()?.vehicleNumber || t.vehicleNumber }}</div></div></div></div>
                @if (t.kind === 'passenger') {
                  <div class="col-6 col-md-4"><div class="fact"><span class="material-icons">event_seat</span><div><div class="label">{{ 'trip.seats' | t }}</div><div class="val">{{ (t.capacity.mode === 'full' ? 'trip.wholeCar' : 'trip.seatsFree') | t: { n: t.capacity.seats } }}</div></div></div></div>
                } @else {
                  <div class="col-6 col-md-4"><div class="fact"><span class="material-icons">inventory</span><div><div class="label">{{ 'trip.space' | t }}</div><div class="val">{{ t.capacity.mode === 'full' ? ('trip.full' | t) : ('trip.part' | t: { t: t.capacity.tons }) }}</div>@if (t.capacity.mode === 'full') {<div class="kg-xs kg-muted">{{ t.capacity.tons }} {{ 'common.t' | t }}</div>}</div></div></div>
                }
                <div class="col-12 col-md-4"><div class="fact"><span class="material-icons">currency_rupee</span><div><div class="label">{{ 'trip.price' | t }}</div><div class="val">{{ i18n.money(t.price.amount) }}@if (t.price.amount != null && t.price.per === 'seat') {<span class="kg-small kg-muted fw-normal"> {{ 'trip.perSeat' | t }}</span>}</div>@if (t.price.amount != null) {<div class="kg-xs kg-muted">{{ t.vehicleRegistration === 'private' && t.kind === 'passenger' ? ('trip.costShare' | t) : t.price.negotiable ? ('common.negotiable' | t) : ('common.fixed' | t) }}</div>}</div></div></div>
              </div>

              @if (t.notes) {
                <div class="kg-divider"></div>
                <div class="label mb-1">{{ 'trip.notes' | t }}</div>
                <p class="mb-0" style="white-space: pre-line">{{ t.notes }}</p>
              }
              <div class="kg-divider"></div>
              <div class="d-flex flex-wrap gap-2 align-items-center">
                <a mat-stroked-button color="primary" [href]="shareUrl()" target="_blank" rel="noopener"><mat-icon>share</mat-icon>{{ 'trip.shareWa' | t }}</a>
                <span class="flex-grow-1"></span>
                @if (!t.isOwner && auth.isLoggedIn()) {
                  <button mat-button class="kg-muted" (click)="report()"><mat-icon>flag</mat-icon>{{ 'trip.report' | t }}</button>
                }
              </div>
            </div>
          </div>

          <div class="col-12 col-lg-5">
            @if (t.isOwner) {
              <div class="kg-card kg-card-pad mb-3">
                <h2 class="kg-section-title">{{ 'trip.yourTrip' | t }}</h2>
                <div class="d-flex gap-3 mb-3">
                  <span class="kg-pill"><span class="material-icons">visibility</span>{{ 'trip.views' | t: { n: t.stats?.views ?? 0 } }}</span>
                  <span class="kg-pill saffron"><span class="material-icons">forum</span>{{ 'trip.enquiries' | t: { n: t.stats?.enquiries ?? 0 } }}</span>
                </div>
                <div class="d-flex flex-wrap gap-2">
                  @if (t.status === 'open') {
                    <a mat-stroked-button color="primary" [routerLink]="['/post']" [queryParams]="{ edit: t.id }"><mat-icon>edit</mat-icon>{{ 'common.edit' | t }}</a>
                    <button mat-flat-button color="primary" (click)="setStatus('filled')"><mat-icon>done_all</mat-icon>{{ 'myTrips.markFilled' | t }}</button>
                  }
                  <a mat-button routerLink="/my/enquiries" [queryParams]="{ tab: 'received' }">{{ 'enq.received' | t }}</a>
                </div>
              </div>
            } @else {
              <div class="kg-card kg-card-pad mb-3 contact-card">
                <h2 class="kg-section-title">{{ 'trip.contactTitle' | t }}</h2>
                <a class="d-flex align-items-center gap-3 text-decoration-none text-reset mb-3" [routerLink]="['/u', t.driver.id]">
                  <span class="avatar">{{ t.driver.name.charAt(0) }}</span>
                  <div class="flex-grow-1">
                    <div class="fw-bold">{{ t.driver.name }}</div>
                    <kg-stars [avg]="t.driver.rating.avg" [count]="t.driver.rating.count" [newLabel]="'trip.newUser' | t" />
                    <div class="kg-xs kg-muted">{{ 'trip.memberSince' | t: { date: i18n.monthYear(t.driver.memberSince) } }}</div>
                  </div>
                  <span class="material-icons kg-muted">chevron_right</span>
                </a>

                @if (t.status !== 'open') {
                  <div class="kg-pill danger">{{ 'trip.closed' | t }}</div>
                } @else if (contact()) {
                  <div class="phone">{{ contact()!.phone }}</div>
                  <div class="row g-2 mt-1">
                    <div class="col-6"><a mat-flat-button color="primary" class="w-100" [href]="contact()!.telUrl"><mat-icon>call</mat-icon>{{ 'trip.call' | t }}</a></div>
                    <div class="col-6"><a mat-flat-button class="w-100 wa" [href]="contact()!.whatsappUrl" target="_blank" rel="noopener"><mat-icon>chat</mat-icon>{{ 'trip.whatsapp' | t }}</a></div>
                  </div>
                  <p class="kg-small kg-muted mt-2 mb-0">{{ 'trip.contactHint' | t }}</p>
                } @else if (!auth.isLoggedIn()) {
                  <a mat-flat-button color="accent" class="w-100" routerLink="/login" [queryParams]="{ returnUrl: '/trips/' + t.id }"><mat-icon>lock_open</mat-icon>{{ 'trip.loginToContact' | t }}</a>
                } @else if (!auth.profileComplete()) {
                  <a mat-flat-button color="accent" class="w-100" routerLink="/profile" [queryParams]="{ next: '/trips/' + t.id }"><mat-icon>person</mat-icon>{{ 'trip.completeProfile' | t }}</a>
                } @else {
                  <button mat-flat-button color="accent" class="w-100" (click)="reveal()" [disabled]="revealing()"><mat-icon>call</mat-icon>{{ 'trip.showNumber' | t }}</button>
                }
              </div>
            }
            <div class="safety"><span class="material-icons">shield</span><div>{{ (t.kind === 'passenger' ? 'trip.safetyPassenger' : 'trip.safety') | t }}<div class="kg-xs mt-1">{{ (t.kind === 'passenger' ? (t.vehicleRegistration === 'private' ? 'trip.carpoolNote' : 'trip.taxiNote') : 'trip.goodsOnly') | t }} <a routerLink="/legal/safety">{{ 'footer.safety' | t }}</a></div></div></div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .gallery .main { position: relative; display: block; width: 100%; aspect-ratio: 4 / 3; max-height: 440px; padding: 0; border: 0; border-radius: 14px; overflow: hidden; background: #0f172a; cursor: zoom-in; }
    .gallery .main img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .gallery .chip { position: absolute; left: 12px; bottom: 12px; background: rgba(15, 23, 42, .72); color: #fff; font-weight: 600; font-size: .82rem; padding: 4px 10px; border-radius: 999px; }
    .gallery .expand { position: absolute; right: 10px; top: 10px; color: #fff; background: rgba(15, 23, 42, .55); border-radius: 8px; padding: 4px; }
    .thumbs { display: flex; gap: 8px; margin-top: 8px; overflow-x: auto; scrollbar-width: none; }
    .th { flex: 0 0 72px; height: 54px; padding: 0; border: 2px solid transparent; border-radius: 10px; overflow: hidden; cursor: pointer; background: #eef2f9; opacity: .75; }
    .th.on { border-color: var(--kg-saffron); opacity: 1; }
    .th img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .art { max-width: 380px; margin: 0 auto; text-align: center; }
    .art span { display: block; margin-top: 4px; }
    .timeline { position: relative; padding-left: 8px; }
    .stop { display: flex; gap: 14px; align-items: flex-start; position: relative; padding-bottom: 14px; }
    .stop:not(:last-child)::before { content: ''; position: absolute; left: 6px; top: 18px; bottom: 0; width: 2px; background: repeating-linear-gradient(to bottom, #c9d3e6 0 4px, transparent 4px 8px); }
    .dot { width: 14px; height: 14px; border-radius: 50%; margin-top: 6px; flex: 0 0 auto; border: 3px solid #fff; box-shadow: 0 0 0 2px #c9d3e6; }
    .dot.start { background: var(--kg-navy); box-shadow: 0 0 0 2px var(--kg-navy); }
    .dot.via { background: #fff; width: 12px; height: 12px; margin-left: 1px; }
    .dot.end { background: var(--kg-saffron); box-shadow: 0 0 0 2px var(--kg-saffron); }
    .fact { display: flex; gap: 10px; align-items: flex-start; } .fact .material-icons { color: var(--kg-navy-2); background: #eef2f9; border-radius: 10px; padding: 6px; font-size: 20px; }
    .label { font-size: .75rem; color: var(--kg-muted); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
    .val { font-weight: 700; }
    .avatar { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: var(--kg-navy); color: #fff; font-weight: 800; font-size: 1.2rem; flex: 0 0 auto; }
    .contact-card { border-top: 4px solid var(--kg-saffron); }
    .phone { font-size: 1.6rem; font-weight: 800; letter-spacing: .02em; color: var(--kg-navy); }
    .wa { background: #1fa855 !important; color: #fff !important; }
    .safety { display: flex; gap: 10px; background: #fff8e6; border: 1px solid #fde7b0; color: #7a5200; padding: 12px 16px; border-radius: 12px; font-size: .88rem; font-weight: 500; }
  `],
})
export class TripDetailComponent implements OnChanges {
  @Input() id!: string;
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly icons = VEHICLE_ICONS;

  readonly trip = signal<Trip | null>(null);
  readonly contact = signal<ContactInfo | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly revealing = signal(false);
  /** Index of the photo shown large in the gallery. */
  readonly active = signal(0);
  readonly media = (path: string) => this.api.media(path);

  openViewer(index: number): void {
    const t = this.trip();
    if (!t?.vehiclePhotos.length) return;
    const photos = t.vehiclePhotos.map((p) => ({ slot: p.slot, src: this.media(p.url) }));
    this.dialog.open(PhotoViewerComponent, PhotoViewerComponent.config(photos, index)).afterClosed().subscribe();
  }
  readonly shareUrl = computed(() => {
    const t = this.trip();
    if (!t) return '';
    const text = this.i18n.t('trip.shareText', { route: `${this.i18n.city(t.from)} → ${this.i18n.city(t.to)}`, date: this.i18n.date(t.departDate) });
    return WHATSAPP_SHARE(`${text} ${location.origin}/trips/${t.id}`);
  });

  ngOnChanges(): void {
    this.loading.set(true);
    this.contact.set(null);
    this.api.trip(this.id).subscribe({
      next: (t) => (this.trip.set(t), this.active.set(0), this.loading.set(false)),
      error: (e) => {
        this.loading.set(false);
        // Missing/invalid trip → inline "not found" view; network or server problems → error dialog.
        if (e?.status === 404 || e?.status === 400) this.notFound.set(true);
        else this.notify.error(e);
      },
    });
  }

  reveal(): void {
    this.revealing.set(true);
    this.api.contact(this.id).subscribe({
      next: (c) => (this.contact.set(c), this.revealing.set(false)),
      error: (e) => (this.revealing.set(false), this.notify.error(e)),
    });
  }

  setStatus(status: 'filled'): void {
    this.dialog.open(ConfirmDialogComponent, { data: { title: this.i18n.t('myTrips.markFilled') + '?' } }).afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.api.setTripStatus(this.id, status).subscribe({ next: (t) => (this.trip.set(t), this.notify.success('myTrips.updated')), error: (e) => this.notify.error(e) });
    });
  }

  report(): void {
    this.dialog.open(ReportDialogComponent, { data: { targetType: 'trip', targetId: this.id }, width: '440px' });
  }
}
