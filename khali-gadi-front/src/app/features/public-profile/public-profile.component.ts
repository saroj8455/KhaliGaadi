import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { PublicProfile } from '../../core/models';
import { StarsComponent } from '../../shared/stars.component';
import { ReportDialogComponent } from '../../shared/dialogs';

@Component({
  selector: 'app-public-profile',
  standalone: true,
  imports: [...MATERIAL, TPipe, StarsComponent],
  template: `
    <div class="container kg-page" style="max-width: 760px">
      @if (p(); as u) {
        <div class="kg-card kg-card-pad d-flex flex-wrap gap-3 align-items-center">
          <span class="avatar">{{ u.name.charAt(0) }}</span>
          <div class="flex-grow-1">
            <h1 class="kg-page-title mb-1">{{ u.name }}</h1>
            <kg-stars [avg]="u.rating.avg" [count]="u.rating.count" [newLabel]="'trip.newUser' | t" />
            <div class="kg-small kg-muted mt-1">{{ 'trip.memberSince' | t: { date: i18n.monthYear(u.memberSince) } }}</div>
          </div>
          <div class="d-flex flex-column gap-1">
            <span class="kg-pill"><span class="material-icons">route</span>{{ 'user.tripsPosted' | t: { n: u.tripsPosted } }}</span>
            <span class="kg-pill success"><span class="material-icons">verified</span>{{ 'user.verifiedVehicles' | t: { n: u.verifiedVehicles } }}</span>
          </div>
        </div>
        <h2 class="kg-section-title mt-4">{{ 'user.reviews' | t }}</h2>
        @for (r of u.reviews; track r.id) {
          <div class="kg-card kg-card-pad mb-2">
            <div class="d-flex justify-content-between">
              <span class="fw-semibold">{{ r.from }}</span>
              <span class="kg-stars">@for (s of [1, 2, 3, 4, 5]; track s) { <span class="material-icons">{{ s <= r.rating ? 'star' : 'star_border' }}</span> }</span>
            </div>
            @if (r.text) { <p class="mb-0 mt-1">{{ r.text }}</p> }
            <div class="kg-xs kg-muted mt-1">{{ i18n.monthYear(r.createdAt) }}</div>
          </div>
        } @empty { <p class="kg-muted">{{ 'user.noReviews' | t }}</p> }
        @if (auth.isLoggedIn() && auth.user()?.id !== u.id) {
          <button mat-button class="kg-muted mt-2" (click)="report(u.id)"><mat-icon>flag</mat-icon>{{ 'report.title' | t }}</button>
        }
      } @else { <mat-progress-bar mode="indeterminate" /> }
    </div>
  `,
  styles: [`.avatar { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: var(--kg-navy); color: #fff; font-weight: 800; font-size: 1.6rem; }`],
})
export class PublicProfileComponent implements OnChanges {
  @Input() id!: string;
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly p = signal<PublicProfile | null>(null);

  ngOnChanges(): void {
    this.api.publicProfile(this.id).subscribe((p) => this.p.set(p));
  }

  report(id: string): void {
    this.dialog.open(ReportDialogComponent, { data: { targetType: 'user', targetId: id }, width: '440px' });
  }
}
