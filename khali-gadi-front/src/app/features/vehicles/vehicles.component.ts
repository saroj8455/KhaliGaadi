import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { PHOTO_SLOTS, PhotoSlot, Vehicle, VehiclePhoto } from '../../core/models';
import { VEHICLE_ICONS } from '../../core/util';
import { ConfirmDialogComponent } from '../../shared/dialogs';
import { VehicleDialogComponent } from './vehicle-dialog.component';
import { PhotoEditorComponent } from './photo-editor.component';
import { PhotoViewerComponent } from '../../shared/photo-viewer.component';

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
                  @if (v.model) { <div class="fw-semibold kg-small">{{ v.model.name }}</div> }
                  <div class="kg-small kg-muted">{{ 'vt.' + v.type | t }} · @if (v.kind === 'passenger') { {{ 'vehicles.seatsN' | t: { n: v.seats } }} · {{ 'reg.' + v.registration | t }} } @else { {{ v.capacityTons }} {{ 'common.t' | t }} · {{ 'body.' + v.bodyType | t }} }</div>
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

              <div class="tour mb-3">
                <div class="d-flex justify-content-between align-items-baseline mb-2">
                  <span class="fw-semibold">{{ 'photos.title' | t }}</span>
                  <span class="kg-xs kg-muted">{{ 'photos.count' | t: { n: v.photos.length } }}</span>
                </div>
                <div class="slots">
                  @for (slot of slots; track slot) {
                    @if (photoOf(v, slot); as p) {
                      <button type="button" class="slot has" [matMenuTriggerFor]="menu" [matMenuTriggerData]="{ v: v, slot: slot }" [attr.aria-label]="('photos.slot.' + slot | t) + ' · ' + ('photos.status.' + p.status | t)">
                        @if (thumbs()[key(v, p)]; as src) { <img [src]="src" alt="" /> } @else { <span class="material-icons kg-muted">image</span> }
                        <span class="badge" [class]="p.status"><span class="material-icons">{{ statusIcon[p.status] }}</span></span>
                        <span class="cap">{{ 'photos.slot.' + slot | t }}</span>
                      </button>
                    } @else {
                      <button type="button" class="slot empty" (click)="editPhoto(v, slot)" [matTooltip]="'photos.tip.' + slot | t">
                        <span class="material-icons">add_a_photo</span>
                        <span class="cap">{{ 'photos.slot.' + slot | t }}</span>
                      </button>
                    }
                  }
                </div>
                @for (p of rejected(v); track p.slot) {
                  <div class="kg-xs text-danger mt-1"><b>{{ 'photos.slot.' + p.slot | t }}:</b> {{ 'photos.status.rejected' | t }}@if (p.note) { · {{ p.note }} }</div>
                }
                @if (hasPending(v)) { <div class="kg-xs kg-muted mt-1">{{ 'photos.pendingHint' | t }}</div> }
              </div>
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
      <mat-menu #menu="matMenu">
        <ng-template matMenuContent let-v="v" let-slot="slot">
          <button mat-menu-item (click)="view(v, slot)"><mat-icon>visibility</mat-icon>{{ 'common.view' | t }}</button>
          <button mat-menu-item (click)="editPhoto(v, slot)"><mat-icon>swap_horiz</mat-icon>{{ 'photos.replace' | t }}</button>
          <button mat-menu-item (click)="removePhoto(v, slot)"><mat-icon>delete_outline</mat-icon>{{ 'common.delete' | t }}</button>
        </ng-template>
      </mat-menu>
      @if (vehicles().length) {
        <div class="text-center mt-4"><a mat-flat-button color="accent" routerLink="/post"><mat-icon>add_road</mat-icon>{{ 'nav.post' | t }}</a></div>
      }
    </div>
  `,
  styles: [`
    .plate { font-weight: 800; letter-spacing: .06em; font-size: 1.1rem; }
    .slots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
    .slot { position: relative; aspect-ratio: 4 / 3; border-radius: 10px; overflow: hidden; padding: 0; cursor: pointer; display: grid; place-items: center; font: inherit; }
    .slot.empty { border: 1.5px dashed #b8c4da; background: #f7f9fc; color: var(--kg-navy-2); }
    .slot.empty:hover { border-color: var(--kg-saffron); color: var(--kg-saffron); background: var(--kg-saffron-soft); }
    .slot.has { border: 1px solid var(--kg-border); background: #eef2f9; }
    .slot img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .slot .material-icons { font-size: 20px; margin-top: -10px; }
    .cap { position: absolute; left: 0; right: 0; bottom: 0; font-size: .62rem; font-weight: 600; line-height: 1.6; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 2px; }
    .slot.has .cap { background: rgba(15, 23, 42, .6); color: #fff; }
    .badge { position: absolute; top: 3px; right: 3px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; color: #fff; }
    .badge .material-icons { font-size: 13px; margin: 0; }
    .badge.pending { background: var(--kg-saffron); } .badge.approved { background: var(--kg-success); } .badge.rejected { background: #c62828; }
    .upload { cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 0 16px; height: 40px; border: 1px solid var(--kg-border); border-radius: 12px; font-weight: 600; color: var(--kg-navy); }
  `],
})
export class VehiclesComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly i18n = inject(I18nService);
  readonly icons = VEHICLE_ICONS;
  readonly vehicles = signal<Vehicle[]>([]);
  readonly loading = signal(true);
  readonly uploading = signal<string | null>(null);
  readonly slots = PHOTO_SLOTS;
  readonly statusIcon = { pending: 'hourglass_top', approved: 'check', rejected: 'priority_high' } as const;
  /** Owner thumbnails (pending photos are private, so they are fetched with auth and shown as blob URLs). */
  readonly thumbs = signal<Record<string, string>>({});

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.vehicles().subscribe({ next: (v) => (this.vehicles.set(v), this.loading.set(false), this.loadThumbs(v)), error: (e) => (this.loading.set(false), this.notify.error(e)) });
  }

  key(v: Vehicle, p: VehiclePhoto): string {
    return `${v.id}:${p.slot}:${p.uploadedAt}`;
  }
  photoOf(v: Vehicle, slot: PhotoSlot): VehiclePhoto | undefined {
    return v.photos.find((p) => p.slot === slot);
  }
  rejected(v: Vehicle): VehiclePhoto[] {
    return v.photos.filter((p) => p.status === 'rejected');
  }
  hasPending(v: Vehicle): boolean {
    return v.photos.some((p) => p.status === 'pending');
  }

  private loadThumbs(list: Vehicle[]): void {
    for (const v of list) for (const p of v.photos) {
      const k = this.key(v, p);
      if (this.thumbs()[k]) continue;
      this.api.photoFile(v.id, p.slot, 'sm').subscribe({ next: (b) => this.thumbs.update((t) => ({ ...t, [k]: URL.createObjectURL(b) })), error: () => undefined });
    }
  }

  editPhoto(v: Vehicle, slot: PhotoSlot): void {
    this.dialog.open(PhotoEditorComponent, { data: { vehicleId: v.id, slot }, width: '560px', maxWidth: 'calc(100vw - 24px)', autoFocus: false })
      .afterClosed().subscribe((updated?: Vehicle) => updated && this.load());
  }

  view(v: Vehicle, slot: PhotoSlot): void {
    const photos = this.slots.map((s) => this.photoOf(v, s)).filter((p): p is VehiclePhoto => !!p);
    forkJoin(photos.map((p) => this.api.photoFile(v.id, p.slot, 'lg'))).subscribe({
      next: (blobs) => {
        const items = photos.map((p, i) => ({ slot: p.slot, src: URL.createObjectURL(blobs[i]) }));
        this.dialog.open(PhotoViewerComponent, PhotoViewerComponent.config(items, Math.max(0, photos.findIndex((p) => p.slot === slot))))
          .afterClosed().subscribe(() => items.forEach((x) => URL.revokeObjectURL(x.src)));
      },
      error: (e) => this.notify.error(e),
    });
  }

  removePhoto(v: Vehicle, slot: PhotoSlot): void {
    this.dialog.open(ConfirmDialogComponent, { data: { title: this.i18n.t('photos.deleteConfirm'), danger: true, confirm: this.i18n.t('common.delete') } })
      .afterClosed()
      .subscribe((ok) => ok && this.api.deletePhoto(v.id, slot).subscribe({ next: () => (this.notify.success('photos.deleted'), this.load()), error: (e) => this.notify.error(e) }));
  }

  ngOnDestroy(): void {
    Object.values(this.thumbs()).forEach((u) => URL.revokeObjectURL(u));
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
