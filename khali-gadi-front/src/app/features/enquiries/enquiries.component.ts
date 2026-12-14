import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { Enquiry } from '../../core/models';
import { ReviewDialogComponent } from '../../shared/dialogs';
import { StarsComponent } from '../../shared/stars.component';

@Component({
  selector: 'app-enquiries',
  standalone: true,
  imports: [RouterLink, ...MATERIAL, TPipe, StarsComponent],
  template: `
    <div class="container-xl kg-page">
      <h1 class="kg-page-title mb-3">{{ 'enq.title' | t }}</h1>
      <mat-tab-group mat-stretch-tabs="false" [selectedIndex]="tab === 'received' ? 1 : 0" (selectedIndexChange)="switch($event)" animationDuration="150ms">
        <mat-tab [label]="'enq.sent' | t" />
        <mat-tab [label]="'enq.received' | t" />
      </mat-tab-group>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <div class="pt-3">
        @for (e of items(); track e.id) {
          <div class="kg-card kg-card-pad mb-3">
            <div class="row g-3 align-items-center">
              <div class="col-12 col-md-4">
                @if (e.trip) {
                  <a class="kg-route fs-6 text-decoration-none text-reset" [routerLink]="['/trips', e.trip.id]">
                    {{ i18n.lang() === 'hi' ? e.trip.fromHi : e.trip.from }}<span class="arrow">→</span>{{ i18n.lang() === 'hi' ? e.trip.toHi : e.trip.to }}
                  </a>
                  <div class="kg-small kg-muted">{{ i18n.date(e.trip.departDate) }} · {{ 'vt.' + e.trip.vehicleType | t }} · {{ 'status.' + e.trip.status | t }}</div>
                }
              </div>
              <div class="col-12 col-md-4">
                @if (e.counterpart; as c) {
                  <div class="d-flex align-items-center gap-2">
                    <span class="avatar">{{ c.name.charAt(0) }}</span>
                    <div>
                      <a class="fw-semibold text-decoration-none text-reset" [routerLink]="['/u', c.id]">{{ c.name }}</a>
                      <div class="kg-small"><a [href]="'tel:' + c.phone">{{ c.phone }}</a></div>
                      <kg-stars [avg]="c.rating.avg" [count]="c.rating.count" [showNew]="false" />
                    </div>
                  </div>
                }
              </div>
              <div class="col-12 col-md-4 d-flex flex-wrap gap-1 justify-content-md-end align-items-center">
                @if (e.counterpart; as c) {
                  <a mat-icon-button [href]="'tel:' + c.phone" [attr.aria-label]="'trip.call' | t"><mat-icon>call</mat-icon></a>
                  <a mat-icon-button [href]="wa(c.phone)" target="_blank" rel="noopener" aria-label="WhatsApp"><mat-icon>chat</mat-icon></a>
                }
                @if (e.outcome === 'unknown') {
                  <button mat-stroked-button color="primary" [matMenuTriggerFor]="o">{{ 'enq.didItWork' | t }}</button>
                  <mat-menu #o="matMenu">
                    <button mat-menu-item (click)="outcome(e, 'matched')"><mat-icon>thumb_up</mat-icon>{{ 'enq.matched' | t }}</button>
                    <button mat-menu-item (click)="outcome(e, 'not-matched')"><mat-icon>thumb_down</mat-icon>{{ 'enq.notMatched' | t }}</button>
                  </mat-menu>
                } @else {
                  <span class="kg-pill" [class.success]="e.outcome === 'matched'" [class.muted]="e.outcome !== 'matched'">{{ 'enq.outcome.' + e.outcome | t }}</span>
                }
                @if (e.canReview && e.counterpart) {
                  <button mat-flat-button color="accent" (click)="rate(e)"><mat-icon>star</mat-icon>{{ 'enq.rate' | t }}</button>
                }
              </div>
            </div>
          </div>
        } @empty {
          @if (!loading()) { <div class="kg-card kg-empty"><span class="material-icons">forum</span><p class="kg-muted mt-2 mb-0">{{ 'enq.none' | t }}</p></div> }
        }
      </div>
    </div>
  `,
  styles: [`.avatar { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: #eef2f9; color: var(--kg-navy); font-weight: 800; flex: 0 0 auto; }`],
})
export class EnquiriesComponent implements OnInit {
  @Input() tab?: string;
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly items = signal<Enquiry[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.load();
  }

  switch(i: number): void {
    this.router.navigate([], { queryParams: { tab: i === 1 ? 'received' : null }, replaceUrl: true });
    this.tab = i === 1 ? 'received' : undefined;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.enquiries(this.tab === 'received' ? 'driver' : 'customer').subscribe({
      next: (e) => (this.items.set(e), this.loading.set(false)),
      error: (err) => (this.loading.set(false), this.notify.error(err)),
    });
  }

  outcome(e: Enquiry, o: 'matched' | 'not-matched'): void {
    this.api.setOutcome(e.id, o).subscribe({
      next: () => {
        this.items.update((list) => list.map((x) => (x.id === e.id ? { ...x, outcome: o } : x)));
        if (o === 'matched' && e.canReview) this.rate({ ...e, outcome: o });
      },
      error: (err) => this.notify.error(err),
    });
  }

  rate(e: Enquiry): void {
    this.dialog.open(ReviewDialogComponent, { data: { enquiryId: e.id, name: e.counterpart?.name }, width: '420px' }).afterClosed().subscribe((ok) => ok && this.load());
  }

  wa(phone: string): string {
    return `https://wa.me/${phone.replace(/\D/g, '')}`;
  }
}
