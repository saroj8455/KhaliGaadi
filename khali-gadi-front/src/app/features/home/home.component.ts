import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { Trip } from '../../core/models';
import { TripCardComponent } from '../../shared/trip-card.component';
import { SearchFormComponent, SearchSubmit } from '../../shared/search-form.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, TPipe, TripCardComponent, SearchFormComponent],
  template: `
    <section class="kg-hero">
      <div class="container-xl hero-inner">
        <div class="row">
          <div class="col-12 col-lg-9">
            <span class="eyebrow">{{ 'home.eyebrow' | t }}</span>
            <h1 class="hero-title">{{ 'home.heroTitle' | t }}</h1>
            <p class="hero-sub">{{ 'home.heroSub' | t }}</p>
          </div>
        </div>
        <div class="kg-card search-card">
          <kg-search-form (search)="go($event)" />
        </div>
      </div>
    </section>

    <section class="container-xl why">
      <div class="row g-3">
        @for (w of why; track w.key) {
          <div class="col-12 col-md-4">
            <div class="d-flex gap-3 align-items-start">
              <div class="kg-icon-box" [class.saffron]="w.saffron"><span class="material-icons">{{ w.icon }}</span></div>
              <div>
                <div class="fw-bold">{{ 'home.' + w.key | t }}</div>
                <div class="kg-muted kg-small">{{ 'home.' + w.key + 'Sub' | t }}</div>
              </div>
            </div>
          </div>
        }
      </div>
    </section>

    <section class="container-xl pb-5">
      <div class="d-flex justify-content-between align-items-end mb-3">
        <h2 class="kg-section-title mb-0">{{ 'home.latest' | t }}</h2>
        <a mat-button color="primary" routerLink="/search">{{ 'home.seeAll' | t }} <mat-icon iconPositionEnd>arrow_forward</mat-icon></a>
      </div>
      @if (loading()) {
        <div class="d-flex justify-content-center py-5"><mat-spinner diameter="36" /></div>
      } @else {
        <div class="row g-3">
          @for (t of latest(); track t.id) {
            <div class="col-12 col-md-6 col-lg-4"><kg-trip-card [trip]="t" /></div>
          }
        </div>
      }
    </section>

    <section class="container-xl pb-5">
      <div class="row g-3">
        <div class="col-12 col-lg-6">
          <div class="kg-card kg-card-pad h-100">
            <div class="d-flex align-items-center gap-2 mb-3"><span class="material-icons kg-navy">inventory_2</span><h3 class="kg-section-title mb-0">{{ 'home.howCustomers' | t }}</h3></div>
            @for (s of ['c1', 'c2', 'c3']; track s; let i = $index) {
              <div class="step"><span class="num">{{ i + 1 }}</span>{{ 'home.' + s | t }}</div>
            }
            <a mat-stroked-button color="primary" class="mt-3" routerLink="/search">{{ 'home.findCta' | t }}</a>
          </div>
        </div>
        <div class="col-12 col-lg-6">
          <div class="kg-card kg-card-pad h-100 driver-card">
            <div class="d-flex align-items-center gap-2 mb-3"><span class="material-icons kg-saffron">local_shipping</span><h3 class="kg-section-title mb-0">{{ 'home.howDrivers' | t }}</h3></div>
            @for (s of ['d1', 'd2', 'd3']; track s; let i = $index) {
              <div class="step"><span class="num saffron">{{ i + 1 }}</span>{{ 'home.' + s | t }}</div>
            }
            <a mat-flat-button color="accent" class="mt-3" routerLink="/post"><mat-icon>add</mat-icon>{{ 'home.postCta' | t }}</a>
          </div>
        </div>
      </div>
      <a class="kg-card kg-card-pad mt-3 d-flex align-items-center gap-3" routerLink="/my/alerts">
        <div class="kg-icon-box"><span class="material-icons">notifications_active</span></div>
        <div class="flex-grow-1 fw-semibold">{{ 'home.alertCta' | t }}</div>
        <span class="material-icons kg-muted">chevron_right</span>
      </a>
      <div class="safety mt-3"><span class="material-icons">shield</span>{{ 'trip.safety' | t }}</div>
    </section>
  `,
  styles: [`
    .hero-inner { padding: 48px 12px 28px; }
    @media (min-width: 768px) { .hero-inner { padding: 72px 12px 40px; } }
    .eyebrow { display: inline-block; background: rgba(255,122,0,.18); color: #ffb469; font-weight: 700; font-size: .8rem; padding: 4px 12px; border-radius: 999px; margin-bottom: 14px; }
    .hero-title { font-size: clamp(1.9rem, 5vw, 3.1rem); font-weight: 800; letter-spacing: -.035em; line-height: 1.08; margin: 0 0 14px; }
    .hero-sub { font-size: 1.05rem; color: #c7d2fe; max-width: 640px; margin-bottom: 28px; }
    .search-card { padding: 16px; margin-bottom: -64px; position: relative; z-index: 2; }
    .why { padding-top: 104px; padding-bottom: 40px; }
    .step { display: flex; gap: 12px; align-items: center; padding: 8px 0; font-weight: 500; }
    .num { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #eef2f9; color: var(--kg-navy); font-weight: 800; font-size: .85rem; flex: 0 0 auto; }
    .num.saffron { background: var(--kg-saffron-soft); color: var(--kg-saffron); }
    .driver-card { background: linear-gradient(160deg, #fff 55%, #fff6ec); }
    .safety { display: flex; gap: 8px; align-items: center; background: #fff8e6; border: 1px solid #fde7b0; color: #7a5200; padding: 12px 16px; border-radius: 12px; font-size: .9rem; font-weight: 500; }
  `],
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly latest = signal<Trip[]>([]);
  readonly loading = signal(true);
  readonly why = [
    { key: 'why1', icon: 'percent', saffron: true },
    { key: 'why2', icon: 'call', saffron: false },
    { key: 'why3', icon: 'verified', saffron: false },
  ];

  ngOnInit(): void {
    this.api.latest(6).subscribe({ next: (t) => (this.latest.set(t), this.loading.set(false)), error: (e) => (this.loading.set(false), this.notify.error(e)) });
  }

  go(s: SearchSubmit): void {
    this.router.navigate(['/search'], { queryParams: { from: s.from?.id, to: s.to?.id, date: s.date, kind: s.kind || undefined } });
  }
}
