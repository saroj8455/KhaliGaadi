import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { Trip, TripStatus } from '../../core/models';
import { ConfirmDialogComponent, DateDialogComponent } from '../../shared/dialogs';

@Component({
  selector: 'app-my-trips',
  standalone: true,
  imports: [RouterLink, ...MATERIAL, TPipe],
  template: `
    <div class="container-xl kg-page">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 class="kg-page-title mb-0">{{ 'myTrips.title' | t }}</h1>
        <a mat-flat-button color="accent" routerLink="/post"><mat-icon>add</mat-icon>{{ 'nav.post' | t }}</a>
      </div>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <mat-tab-group mat-stretch-tabs="false" animationDuration="150ms">
        @for (tab of tabs; track tab.key) {
          <mat-tab [label]="(tab.label | t) + ' (' + (tab.key === 'active' ? active().length : past().length) + ')'">
            <div class="pt-3">
              @for (t of tab.key === 'active' ? active() : past(); track t.id) {
                <div class="kg-card kg-card-pad mb-3">
                  <div class="row g-2 align-items-center">
                    <div class="col-12 col-md-5">
                      <a class="kg-route fs-5 text-decoration-none text-reset" [routerLink]="['/trips', t.id]">{{ i18n.city(t.from) }}<span class="arrow">→</span>{{ i18n.city(t.to) }}</a>
                      <div class="kg-small kg-muted">{{ i18n.date(t.departDate) }} · {{ t.vehicleNumber }} · {{ 'vt.' + t.vehicleType | t }}</div>
                    </div>
                    <div class="col-12 col-md-3 d-flex flex-wrap gap-2">
                      <span class="kg-pill" [class.success]="t.status === 'open'" [class.muted]="t.status !== 'open'">{{ 'status.' + t.status | t }}</span>
                      @if (t.hidden) { <span class="kg-pill danger">{{ 'status.hidden' | t }}</span> }
                      <span class="kg-pill"><span class="material-icons">visibility</span>{{ t.stats?.views ?? 0 }}</span>
                      <span class="kg-pill saffron"><span class="material-icons">forum</span>{{ t.stats?.enquiries ?? 0 }}</span>
                    </div>
                    <div class="col-12 col-md-4 d-flex flex-wrap justify-content-md-end gap-1">
                      @if (t.status === 'open') {
                        <a mat-button [routerLink]="['/post']" [queryParams]="{ edit: t.id }"><mat-icon>edit</mat-icon>{{ 'common.edit' | t }}</a>
                        <button mat-button color="primary" (click)="setStatus(t, 'filled')"><mat-icon>done_all</mat-icon>{{ 'myTrips.markFilled' | t }}</button>
                        <button mat-icon-button [matMenuTriggerFor]="more" aria-label="More"><mat-icon>more_vert</mat-icon></button>
                        <mat-menu #more="matMenu">
                          <button mat-menu-item (click)="setStatus(t, 'cancelled')"><mat-icon>cancel</mat-icon>{{ 'myTrips.cancel' | t }}</button>
                          <button mat-menu-item (click)="repost(t)"><mat-icon>replay</mat-icon>{{ 'myTrips.repost' | t }}</button>
                        </mat-menu>
                      } @else {
                        @if (t.status !== 'expired') { <button mat-button (click)="setStatus(t, 'open')"><mat-icon>undo</mat-icon>{{ 'myTrips.reopen' | t }}</button> }
                        <button mat-stroked-button color="primary" (click)="repost(t)"><mat-icon>replay</mat-icon>{{ 'myTrips.repost' | t }}</button>
                      }
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="kg-card kg-empty"><span class="material-icons">route</span><p class="kg-muted mt-2 mb-0">{{ 'myTrips.none' | t }}</p></div>
              }
            </div>
          </mat-tab>
        }
      </mat-tab-group>
    </div>
  `,
})
export class MyTripsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  readonly i18n = inject(I18nService);
  readonly trips = signal<Trip[]>([]);
  readonly loading = signal(true);
  readonly active = computed(() => this.trips().filter((t) => t.status === 'open').sort((a, b) => a.departDate.localeCompare(b.departDate)));
  readonly past = computed(() => this.trips().filter((t) => t.status !== 'open'));
  readonly tabs = [{ key: 'active', label: 'myTrips.active' }, { key: 'past', label: 'myTrips.past' }];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.myTrips().subscribe({ next: (t) => (this.trips.set(t), this.loading.set(false)), error: (e) => (this.loading.set(false), this.notify.error(e)) });
  }

  setStatus(t: Trip, status: Exclude<TripStatus, 'expired'>): void {
    const run = () => this.api.setTripStatus(t.id, status).subscribe({ next: () => (this.notify.success('myTrips.updated'), this.load()), error: (e) => this.notify.error(e) });
    if (status !== 'cancelled') return void run();
    this.dialog.open(ConfirmDialogComponent, { data: { title: this.i18n.t('myTrips.cancelConfirm'), danger: true } }).afterClosed().subscribe((ok) => ok && run());
  }

  repost(t: Trip): void {
    this.dialog.open(DateDialogComponent, { data: { title: this.i18n.t('myTrips.repostTitle'), label: this.i18n.t('myTrips.newDate') }, width: '380px' })
      .afterClosed()
      .subscribe((date?: string) => date && this.api.repost(t.id, date).subscribe({ next: () => (this.notify.success('post.posted'), this.load()), error: (e) => this.notify.error(e) }));
  }
}
