import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { City, GOODS_TYPES, PASSENGER_TYPES, SearchResult, Trip, VehicleKind, VehicleType, kindOf } from '../../core/models';
import { addDays, fromIsoDate, toIsoDate, today } from '../../core/util';
import { TripCardComponent } from '../../shared/trip-card.component';
import { SearchFormComponent, SearchSubmit } from '../../shared/search-form.component';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [FormsModule, ...MATERIAL, TPipe, TripCardComponent, SearchFormComponent],
  template: `
    <div class="search-top">
      <div class="container-xl py-3">
        <kg-search-form [compact]="true" [initialFrom]="from()" [initialTo]="to()" [initialDate]="date()" [initialKind]="kind" (search)="onSearch($event)" />
        <div class="d-flex flex-wrap align-items-center gap-3 mt-2">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filter">
            <mat-label>{{ 'search.type' | t }}</mat-label>
            <mat-select [(ngModel)]="type" (selectionChange)="reload()">
              <mat-option value="">{{ 'search.anyType' | t }}</mat-option>
              @for (v of types(); track v) { <mat-option [value]="v">{{ 'vt.' + v | t }}</mat-option> }
            </mat-select>
          </mat-form-field>
          @if (kind === 'passenger') {
            <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filter">
              <mat-label>{{ 'search.seats' | t }}</mat-label>
              <mat-select [(ngModel)]="seats" (selectionChange)="reload()">
                <mat-option [value]="null">{{ 'search.anySeats' | t }}</mat-option>
                @for (n of [1, 2, 3, 4, 6, 10]; track n) { <mat-option [value]="n">{{ 'search.seatsN' | t: { n } }}</mat-option> }
              </mat-select>
            </mat-form-field>
          }
          @if (date()) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filter">
              <mat-label>{{ 'search.flex' | t }}</mat-label>
              <mat-select [(ngModel)]="flex" (selectionChange)="reload()">
                <mat-option [value]="0">{{ 'search.exact' | t }}</mat-option>
                @for (n of [1, 2, 3, 5, 7]; track n) { <mat-option [value]="n">{{ 'search.flexN' | t: { n } }}</mat-option> }
              </mat-select>
            </mat-form-field>
          }
          <mat-slide-toggle [(ngModel)]="nearby" (change)="reload()" color="primary">{{ 'search.nearby' | t: { km: radius } }}</mat-slide-toggle>
        </div>
      </div>
    </div>

    <div class="container-xl kg-page">
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" class="mb-3" />
      }
      @if (result(); as r) {
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h1 class="kg-section-title mb-0">
            @if (from() || to()) {
              <span class="kg-route">{{ from() ? i18n.city(from()) : '…' }}<span class="arrow">→</span>{{ to() ? i18n.city(to()) : '…' }}</span>
            }
          </h1>
          <span class="kg-muted kg-small">{{ 'search.results' | t: { n: r.total } }}</span>
        </div>

        @if (items().length) {
          <div class="row g-3">
            @for (t of items(); track t.id) {
              <div class="col-12 col-md-6 col-lg-4"><kg-trip-card [trip]="t" /></div>
            }
          </div>
          @if (items().length < r.total) {
            <div class="text-center mt-4"><button mat-stroked-button color="primary" (click)="more()" [disabled]="loading()">{{ 'search.loadMore' | t }}</button></div>
          }
        } @else if (!loading()) {
          <div class="kg-card kg-empty">
            <span class="material-icons">travel_explore</span>
            <h2 class="kg-section-title mt-2">{{ 'search.none' | t }}</h2>
            <p class="kg-muted mx-auto" style="max-width: 460px">{{ 'search.noneSub' | t }}</p>
            <div class="d-flex flex-wrap justify-content-center gap-2">
              @if (!nearby) { <button mat-stroked-button color="primary" (click)="nearby = true; reload()"><mat-icon>near_me</mat-icon>{{ 'search.nearby' | t: { km: radius } }}</button> }
            </div>
          </div>
        }

        @if (from() && to() && kind !== 'passenger') {
          <div class="kg-card kg-card-pad mt-4 d-flex flex-wrap align-items-center gap-3">
            <div class="kg-icon-box saffron"><span class="material-icons">notifications_active</span></div>
            <div class="flex-grow-1">
              <div class="fw-semibold">{{ 'search.createAlert' | t }}</div>
              <div class="kg-muted kg-small">{{ 'alerts.sub' | t }}</div>
            </div>
            <button mat-flat-button color="primary" (click)="createAlert()" [disabled]="alertBusy()">{{ 'alerts.create' | t }}</button>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .search-top { background: #fff; border-bottom: 1px solid var(--kg-border); }
    .filter { width: 190px; }
  `],
})
export class SearchComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);

  readonly from = signal<City | null>(null);
  readonly to = signal<City | null>(null);
  readonly date = signal<string | undefined>(undefined);
  readonly result = signal<SearchResult | null>(null);
  readonly items = signal<Trip[]>([]);
  readonly loading = signal(false);
  readonly alertBusy = signal(false);
  radius = 50;
  kind: VehicleKind | '' = '';
  seats: number | null = null;
  type: VehicleType | '' = '';
  types(): readonly VehicleType[] {
    return this.kind === 'passenger' ? PASSENGER_TYPES : this.kind === 'goods' ? GOODS_TYPES : [...GOODS_TYPES, ...PASSENGER_TYPES];
  }
  flex = 2;
  nearby = false;
  private page = 1;

  ngOnInit(): void {
    this.api.meta().subscribe({ next: (m) => (this.radius = m.nearbyRadiusKm), error: () => undefined });
    this.route.queryParamMap.subscribe((q) => {
      const fromId = q.get('from');
      const toId = q.get('to');
      this.date.set(q.get('date') || undefined);
      this.type = (q.get('type') as VehicleType) || '';
      this.kind = (q.get('kind') as VehicleKind) || '';
      this.seats = this.kind === 'passenger' && q.get('seats') ? Number(q.get('seats')) : null;
      this.flex = q.has('flex') ? Number(q.get('flex')) : 2;
      this.nearby = q.get('nearby') === 'true';
      const keep = (c: City | null, id: string | null) => (c && c.id === id ? of(c) : id ? this.api.city(id).pipe(catchError(() => of(null))) : of(null));
      forkJoin([keep(this.from(), fromId), keep(this.to(), toId)]).subscribe(([f, t]) => {
        this.from.set(f);
        this.to.set(t);
        if (f || t) this.run(true);
        else this.api.latest(12, this.kind || undefined).subscribe((trips) => (this.items.set(trips), this.result.set({ total: trips.length, page: 1, limit: 12, nearbyRadiusKm: this.radius, items: trips })));
      });
    });
  }

  onSearch(s: SearchSubmit): void {
    this.from.set(s.from);
    this.to.set(s.to);
    this.date.set(s.date);
    this.kind = s.kind;
    if (this.type && s.kind && kindOf(this.type) !== s.kind) this.type = '';
    if (s.kind !== 'passenger') this.seats = null;
    this.reload();
  }

  reload(): void {
    this.router.navigate([], {
      queryParams: { from: this.from()?.id, to: this.to()?.id, date: this.date(), kind: this.kind || undefined, seats: this.seats || undefined, type: this.type || undefined, flex: this.date() ? this.flex : undefined, nearby: this.nearby || undefined },
    });
  }

  more(): void {
    this.page++;
    this.run(false);
  }

  private run(reset: boolean): void {
    if (reset) this.page = 1;
    this.loading.set(true);
    this.api
      .search({ from: this.from()?.id, to: this.to()?.id, date: this.date(), flex: this.flex, kind: this.kind, seats: this.seats, type: this.type, nearby: this.nearby, page: this.page })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.items.set(reset ? r.items : [...this.items(), ...r.items]);
          this.loading.set(false);
        },
        error: (e) => {
          this.loading.set(false);
          this.notify.error(e);
        },
      });
  }

  createAlert(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const start = fromIsoDate(this.date()) ?? today();
    const first = addDays(start, this.date() ? -this.flex : 0);
    const dateFrom = toIsoDate(first < today() ? today() : first)!;
    const dateTo = toIsoDate(addDays(start, this.date() ? Math.max(this.flex, 3) : 14))!;
    this.alertBusy.set(true);
    this.api.createLoadRequest({ fromId: this.from()!.id, toId: this.to()!.id, dateFrom, dateTo, vehicleTypes: this.type && kindOf(this.type) === 'goods' ? [this.type] : [] }).subscribe({
      next: () => (this.alertBusy.set(false), this.notify.success('search.alertCreated')),
      error: (e) => (this.alertBusy.set(false), this.notify.error(e)),
    });
  }
}
