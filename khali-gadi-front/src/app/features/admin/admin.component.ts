import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { DatePipe } from '@angular/common';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { AdminReport, AdminSummary, AdminUser, AdminVerification } from '../../core/models';
import { ConfirmDialogComponent } from '../../shared/dialogs';

/** Internal moderation console (English only). */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, ...MATERIAL, TPipe],
  template: `
    <div class="container-xl kg-page">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h1 class="kg-page-title mb-0">Admin</h1>
        <button mat-icon-button (click)="loadAll()" matTooltip="Refresh"><mat-icon>refresh</mat-icon></button>
      </div>
      <mat-tab-group mat-stretch-tabs="false" [selectedIndex]="tabIndex()" (selectedIndexChange)="selectTab($event)" animationDuration="150ms">
        <!-- Overview -->
        <mat-tab label="Overview">
          @if (summary(); as s) {
            <div class="row g-3 pt-3">
              @for (k of kpis(s); track k.label) {
                <div class="col-6 col-md-4 col-xl-3">
                  <div class="kg-card kg-card-pad h-100">
                    <div class="d-flex align-items-center gap-2 mb-1"><span class="material-icons kg-navy">{{ k.icon }}</span><span class="kg-small kg-muted">{{ k.label }}</span></div>
                    <div class="fs-3 fw-800">{{ k.value }}</div>
                  </div>
                </div>
              }
            </div>
            <div class="row g-3 mt-1">
              <div class="col-12 col-lg-4">
                <div class="kg-card kg-card-pad h-100">
                  <h3 class="kg-section-title">Trips by status</h3>
                  @for (e of entries(s.tripsByStatus); track e[0]) {
                    <div class="d-flex justify-content-between kg-small mb-1"><span>{{ 'status.' + e[0] | t }}</span><b>{{ e[1] }}</b></div>
                    <mat-progress-bar mode="determinate" [value]="pct(e[1], s.tripsByStatus)" class="mb-2" />
                  }
                </div>
              </div>
              <div class="col-12 col-md-6 col-lg-4">
                <div class="kg-card kg-card-pad h-100">
                  <h3 class="kg-section-title">Top posted routes</h3>
                  @for (r of s.topRoutes; track $index) { <div class="d-flex justify-content-between py-1"><span>{{ r.from }} → {{ r.to }}</span><b>{{ r.count }}</b></div> }
                </div>
              </div>
              <div class="col-12 col-md-6 col-lg-4">
                <div class="kg-card kg-card-pad h-100">
                  <h3 class="kg-section-title">Top searches (7d)</h3>
                  @for (r of s.topSearches; track $index) {
                    <div class="d-flex justify-content-between py-1"><span>{{ r.from || 'Any' }} → {{ r.to || 'Any' }}</span><span><b>{{ r.count }}</b> @if (r.empty) { <span class="kg-pill danger ms-1">{{ r.empty }} empty</span> }</span></div>
                  } @empty { <p class="kg-muted kg-small">No searches yet.</p> }
                </div>
              </div>
            </div>
            <div class="kg-card kg-card-pad mt-3">
              <h3 class="kg-section-title">Recent trips</h3>
              @for (t of s.recentTrips; track t.id) {
                <div class="d-flex flex-wrap align-items-center gap-2 py-2 border-bottom">
                  <a class="fw-semibold flex-grow-1" [routerLink]="['/trips', t.id]">{{ t.from }} → {{ t.to }}</a>
                  <span class="kg-small kg-muted">{{ t.departDate }} · {{ t.driver }} · {{ 'vt.' + t.vehicleType | t }}</span>
                  <span class="kg-pill" [class.muted]="t.status !== 'open'">{{ t.status }}</span>
                  <button mat-button (click)="hideTrip(t.id, !t.hidden)">{{ t.hidden ? 'Unhide' : 'Hide' }}</button>
                </div>
              }
            </div>
          }
        </mat-tab>

        <!-- Verifications -->
        <mat-tab [label]="'Verifications (' + verifications().length + ')'">
          <div class="pt-3">
            @for (v of verifications(); track v.id) {
              <div class="kg-card kg-card-pad mb-3 d-flex flex-wrap gap-3 align-items-center">
                <div class="flex-grow-1">
                  <div class="fw-800">{{ v.number }} <span class="kg-small kg-muted fw-normal">· {{ 'vt.' + v.type | t }} · {{ v.capacityTons }} t</span></div>
                  <div class="kg-small">{{ v.owner.name }} · {{ v.owner.email }} · {{ v.owner.phone }}</div>
                  <div class="kg-xs kg-muted">Submitted {{ v.submittedAt | date: 'medium' }}</div>
                </div>
                <button mat-stroked-button (click)="viewRc(v.id)"><mat-icon>description</mat-icon>View RC</button>
                <button mat-flat-button color="primary" (click)="verify(v.id, 'verified')"><mat-icon>verified</mat-icon>Approve</button>
                <button mat-button color="warn" (click)="verify(v.id, 'rejected')">Reject</button>
              </div>
            } @empty { <div class="kg-card kg-empty"><span class="material-icons">task_alt</span><p class="kg-muted mt-2 mb-0">No pending verifications.</p></div> }
          </div>
        </mat-tab>

        <!-- Reports -->
        <mat-tab label="Reports">
          <div class="pt-3">
            <mat-button-toggle-group [(ngModel)]="reportStatus" (change)="loadReports()" class="mb-3">
              <mat-button-toggle value="open">Open</mat-button-toggle>
              <mat-button-toggle value="actioned">Actioned</mat-button-toggle>
              <mat-button-toggle value="dismissed">Dismissed</mat-button-toggle>
            </mat-button-toggle-group>
            @for (r of reports(); track r.id) {
              <div class="kg-card kg-card-pad mb-3">
                <div class="d-flex flex-wrap gap-2 align-items-center mb-2">
                  <span class="kg-pill danger">{{ 'reason.' + r.reason | t }}</span>
                  <span class="kg-small kg-muted">{{ r.createdAt | date: 'medium' }} · by {{ r.reporter?.name || r.reporter?.email }}</span>
                </div>
                @if (r.trip) { <div>Trip: <a [routerLink]="['/trips', r.trip.id]">{{ r.trip.route }}</a> ({{ r.trip.status }}{{ r.trip.hidden ? ', hidden' : '' }})</div> }
                @if (r.user) { <div>User: {{ r.user.name }} · {{ r.user.email }} ({{ r.user.status }})</div> }
                @if (r.details) { <p class="kg-small mt-1 mb-2">“{{ r.details }}”</p> }
                @if (r.status === 'open') {
                  <div class="d-flex flex-wrap gap-2">
                    <button mat-button (click)="act(r, 'dismissed', 'none')">Dismiss</button>
                    @if (r.targetType === 'trip') { <button mat-stroked-button color="warn" (click)="act(r, 'actioned', 'hide-trip')">Hide trip</button> }
                    <button mat-flat-button color="warn" (click)="act(r, 'actioned', 'block-user')">Block user</button>
                  </div>
                } @else { <div class="kg-xs kg-muted">{{ r.status }} · {{ r.actionNote }}</div> }
              </div>
            } @empty { <div class="kg-card kg-empty"><span class="material-icons">flag</span><p class="kg-muted mt-2 mb-0">No reports.</p></div> }
          </div>
        </mat-tab>

        <!-- Users -->
        <mat-tab label="Users">
          <div class="pt-3">
            <mat-form-field appearance="outline" style="max-width: 420px">
              <mat-label>Search name, email or phone</mat-label>
              <mat-icon matPrefix>search</mat-icon>
              <input matInput [(ngModel)]="userQuery" (keyup.enter)="loadUsers()" />
            </mat-form-field>
            @for (u of users(); track u.id) {
              <div class="kg-card kg-card-pad mb-2 d-flex flex-wrap gap-3 align-items-center">
                <div class="flex-grow-1">
                  <div class="fw-semibold">{{ u.name || '—' }} @if (u.roles.includes('admin')) { <span class="kg-pill">admin</span> } @if (u.isDemo) { <span class="kg-pill muted">demo</span> }</div>
                  <div class="kg-small kg-muted">{{ u.email }} · {{ u.phone || 'no phone' }} · joined {{ u.createdAt | date }}</div>
                </div>
                <span class="kg-pill" [class.success]="u.status === 'active'" [class.danger]="u.status === 'blocked'">{{ u.status }}</span>
                <button mat-button [color]="u.status === 'active' ? 'warn' : 'primary'" (click)="setUserStatus(u)">{{ u.status === 'active' ? 'Block' : 'Unblock' }}</button>
              </div>
            }
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
})
export class AdminComponent implements OnInit {
  @Input() tab?: string;
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  private readonly tabs = ['overview', 'verifications', 'reports', 'users'];

  readonly summary = signal<AdminSummary | null>(null);
  readonly verifications = signal<AdminVerification[]>([]);
  readonly reports = signal<AdminReport[]>([]);
  readonly users = signal<AdminUser[]>([]);
  readonly tabIndex = signal(0);
  reportStatus: 'open' | 'actioned' | 'dismissed' = 'open';
  userQuery = '';

  ngOnInit(): void {
    this.tabIndex.set(Math.max(0, this.tabs.indexOf(this.tab ?? 'overview')));
    this.loadAll();
  }

  selectTab(i: number): void {
    this.tabIndex.set(i);
    this.router.navigate([], { queryParams: { tab: this.tabs[i] }, replaceUrl: true });
  }

  loadAll(): void {
    this.api.adminSummary().subscribe({ next: (s) => this.summary.set(s), error: (e) => this.notify.error(e) });
    this.api.adminVerifications().subscribe({ next: (v) => this.verifications.set(v), error: (e) => this.notify.error(e) });
    this.loadReports();
    this.loadUsers();
  }
  loadReports(): void {
    this.api.adminReports(this.reportStatus).subscribe({ next: (r) => this.reports.set(r), error: (e) => this.notify.error(e) });
  }
  loadUsers(): void {
    this.api.adminUsers(this.userQuery).subscribe({ next: (u) => this.users.set(u), error: (e) => this.notify.error(e) });
  }

  kpis(s: AdminSummary) {
    const t = s.totals;
    return [
      { icon: 'group', label: 'Users (new 7d)', value: `${t.users} (+${t.newUsers7d})` },
      { icon: 'route', label: 'Open trips', value: t.openTrips },
      { icon: 'forum', label: 'Enquiries (7d)', value: `${t.enquiries} (${t.enquiries7d})` },
      { icon: 'handshake', label: 'Matched', value: t.matched },
      { icon: 'search', label: 'Searches 7d', value: t.searches7d },
      { icon: 'insights', label: 'Search success 7d', value: `${t.searchSuccessRate7d}%` },
      { icon: 'verified', label: 'Pending RC', value: t.pendingVerifications },
      { icon: 'flag', label: 'Open reports', value: t.openReports },
    ];
  }
  entries(r: Record<string, number>): [string, number][] {
    return Object.entries(r);
  }
  pct(n: number, r: Record<string, number>): number {
    const total = Object.values(r).reduce((a, b) => a + b, 0);
    return total ? (n / total) * 100 : 0;
  }

  viewRc(id: string): void {
    this.api.rcFile(id).subscribe({ next: (b) => window.open(URL.createObjectURL(b), '_blank'), error: (e) => this.notify.error(e) });
  }
  verify(id: string, status: 'verified' | 'rejected'): void {
    const note = status === 'rejected' ? prompt('Reason for rejection (shown to the owner):', 'Document not readable') ?? '' : '';
    this.api.adminVerify(id, status, note).subscribe({ next: () => (this.notify.info(`Vehicle ${status}`), this.loadAll()), error: (e) => this.notify.error(e) });
  }
  act(r: AdminReport, status: 'actioned' | 'dismissed', action: 'none' | 'hide-trip' | 'block-user'): void {
    const run = () => this.api.adminActReport(r.id, { status, action }).subscribe({ next: () => (this.notify.info('Done'), this.loadAll()), error: (e) => this.notify.error(e) });
    if (action !== 'block-user') return void run();
    this.dialog.open(ConfirmDialogComponent, { data: { title: 'Block this user?', message: 'Their open trips will be hidden and they will be logged out.', danger: true } })
      .afterClosed().subscribe((ok) => ok && run());
  }
  setUserStatus(u: AdminUser): void {
    const status = u.status === 'active' ? 'blocked' : 'active';
    this.api.adminSetUserStatus(u.id, status).subscribe({ next: () => this.loadUsers(), error: (e) => this.notify.error(e) });
  }
  hideTrip(id: string, hidden: boolean): void {
    this.api.adminHideTrip(id, hidden).subscribe({ next: () => this.loadAll(), error: (e) => this.notify.error(e) });
  }
}
