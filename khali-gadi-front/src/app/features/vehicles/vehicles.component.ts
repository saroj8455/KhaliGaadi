import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { Vehicle } from '../../core/models';
import { VEHICLE_ICONS } from '../../core/util';
import { ConfirmDialogComponent } from '../../shared/dialogs';
import { VehicleDialogComponent } from './vehicle-dialog.component';

@Component({
  selector: 'app-vehicles',
  standalone: true,
  imports: [RouterLink, ...MATERIAL, TPipe],
  template: `
    <div class="container-xl kg-page">
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="kg-page-title">{{ 'vehicles.title' | t }}</h1>
          <p class="kg-muted mb-0">{{ 'vehicles.sub' | t }}</p>
        </div>
        <button mat-flat-button color="primary" (click)="openDialog()"><mat-icon>add</mat-icon>{{ 'vehicles.add' | t }}</button>
      </div>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (!loading() && !vehicles().length) {
        <div class="kg-card kg-empty">
          <span class="material-icons">local_shipping</span>
          <h2 class="kg-section-title mt-2">{{ 'vehicles.none' | t }}</h2>
          <p class="kg-muted">{{ 'vehicles.noneSub' | t }}</p>
          <button mat-flat-button color="accent" (click)="openDialog()"><mat-icon>add</mat-icon>{{ 'vehicles.add' | t }}</button>
        </div>
      }
      <div class="row g-3">
        @for (v of vehicles(); track v.id) {
          <div class="col-12 col-md-6 col-lg-4">
            <div class="kg-card kg-card-pad h-100 d-flex flex-column">
              <div class="d-flex gap-3 align-items-center mb-3">
                <div class="kg-icon-box"><span class="material-icons">{{ icons[v.type] }}</span></div>
                <div class="flex-grow-1">
                  <div class="plate">{{ v.number }}</div>
                  <div class="kg-small kg-muted">{{ 'vt.' + v.type | t }} · {{ v.capacityTons }} {{ 'common.t' | t }} · {{ 'body.' + v.bodyType | t }}</div>
                </div>
              </div>
              <div class="mb-3">
                <span class="kg-pill" [class.success]="v.rc.status === 'verified'" [class.warn]="v.rc.status === 'pending'" [class.danger]="v.rc.status === 'rejected'" [class.muted]="v.rc.status === 'none'">
                  <span class="material-icons">{{ v.rc.status === 'verified' ? 'verified' : v.rc.status === 'pending' ? 'hourglass_top' : v.rc.status === 'rejected' ? 'error' : 'gpp_maybe' }}</span>
                  {{ 'rc.' + v.rc.status | t }}
                </span>
                @if (v.rc.note) { <div class="kg-xs kg-muted mt-1">{{ v.rc.note }}</div> }
              </div>
              @if (v.rc.status !== 'verified') { <p class="kg-xs kg-muted">{{ 'vehicles.rcHint' | t }}</p> }
              <div class="mt-auto d-flex flex-wrap gap-1">
                @if (v.rc.status !== 'verified') {
                  <label class="upload">
                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden (change)="upload(v, $event)" />
                    <mat-icon>upload_file</mat-icon>{{ (v.rc.hasFile ? 'vehicles.reuploadRc' : 'vehicles.uploadRc') | t }}
                  </label>
                }
                @if (v.rc.hasFile) { <button mat-button (click)="viewRc(v)"><mat-icon>description</mat-icon>{{ 'vehicles.viewRc' | t }}</button> }
                <span class="flex-grow-1"></span>
                <button mat-icon-button (click)="openDialog(v)" [attr.aria-label]="'common.edit' | t"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(v)" [attr.aria-label]="'common.delete' | t"><mat-icon>delete_outline</mat-icon></button>
              </div>
              @if (uploading() === v.id) { <mat-progress-bar mode="indeterminate" class="mt-2" /> }
            </div>
          </div>
        }
      </div>
      @if (vehicles().length) {
        <div class="text-center mt-4"><a mat-flat-button color="accent" routerLink="/post"><mat-icon>add_road</mat-icon>{{ 'nav.post' | t }}</a></div>
      }
    </div>
  `,
  styles: [`
    .plate { font-weight: 800; letter-spacing: .06em; font-size: 1.1rem; }
    .upload { cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 0 16px; height: 40px; border: 1px solid var(--kg-border); border-radius: 12px; font-weight: 600; color: var(--kg-navy); }
  `],
})
export class VehiclesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly i18n = inject(I18nService);
  readonly icons = VEHICLE_ICONS;
  readonly vehicles = signal<Vehicle[]>([]);
  readonly loading = signal(true);
  readonly uploading = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.vehicles().subscribe({ next: (v) => (this.vehicles.set(v), this.loading.set(false)), error: (e) => (this.loading.set(false), this.notify.error(e)) });
  }

  openDialog(vehicle?: Vehicle): void {
    this.dialog.open(VehicleDialogComponent, { data: { vehicle }, width: '480px' }).afterClosed().subscribe((v) => v && this.load());
  }

  upload(v: Vehicle, ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.uploading.set(v.id);
    this.api.uploadRc(v.id, file).subscribe({
      next: () => (this.uploading.set(null), this.notify.success('vehicles.uploaded'), this.load()),
      error: (e) => (this.uploading.set(null), this.notify.error(e)),
    });
  }

  viewRc(v: Vehicle): void {
    this.api.rcFile(v.id).subscribe({ next: (blob) => window.open(URL.createObjectURL(blob), '_blank'), error: (e) => this.notify.error(e) });
  }

  remove(v: Vehicle): void {
    this.dialog.open(ConfirmDialogComponent, { data: { title: this.i18n.t('vehicles.deleteConfirm', { n: v.number }), danger: true, confirm: this.i18n.t('common.delete') } })
      .afterClosed()
      .subscribe((ok) => ok && this.api.deleteVehicle(v.id).subscribe({ next: () => (this.notify.success('vehicles.removed'), this.load()), error: (e) => this.notify.error(e) }));
  }
}
