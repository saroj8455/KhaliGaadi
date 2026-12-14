import { Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { PhotoSlot } from '../../core/models';

interface Rect { x: number; y: number; w: number; h: number }
const MAX_SIDE = 1600;
const SLOT_ICONS: Record<PhotoSlot, string> = { front: 'directions_car', side: 'local_shipping', back: 'door_back', cargo: 'inventory_2', cabin: 'airline_seat_recline_normal' };

/**
 * Pick or take one photo for a slot, blur the number plate / faces by dragging boxes over them
 * (pixelated in the browser, so the clear version never leaves the phone), then upload.
 * Closes with the updated Vehicle.
 */
@Component({
  standalone: true,
  imports: [...MATERIAL, TPipe],
  template: `
    <h2 mat-dialog-title class="d-flex align-items-center gap-2"><span class="material-icons kg-navy">{{ slotIcon }}</span>{{ 'photos.slot.' + data.slot | t }}</h2>
    <mat-dialog-content>
      <input #camera type="file" accept="image/*" capture="environment" hidden (change)="onFile($event)" />
      <input #gallery type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="onFile($event)" />

      @if (!loaded()) {
        <div class="pick">
          <span class="material-icons big">{{ slotIcon }}</span>
          <p class="mb-3">{{ 'photos.tip.' + data.slot | t }}</p>
          <div class="d-flex flex-wrap gap-2 justify-content-center">
            <button mat-flat-button color="primary" type="button" (click)="camera.click()"><mat-icon>photo_camera</mat-icon>{{ 'photos.take' | t }}</button>
            <button mat-stroked-button color="primary" type="button" (click)="gallery.click()"><mat-icon>photo_library</mat-icon>{{ 'photos.choose' | t }}</button>
          </div>
        </div>
      }

      <div class="stage" [hidden]="!loaded()" [style.max-width]="stageMax()">
        <canvas #canvas (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="up()" (pointerleave)="up()"></canvas>
        @if (drag(); as d) { <div class="sel" [style.left.px]="d.x" [style.top.px]="d.y" [style.width.px]="d.w" [style.height.px]="d.h"></div> }
      </div>
      @if (loaded()) {
        <p class="hint"><span class="material-icons">blur_on</span>{{ 'photos.blurHint' | t }}</p>
        <div class="d-flex flex-wrap gap-2">
          <button mat-stroked-button type="button" (click)="undo()" [disabled]="!blurs().length"><mat-icon>undo</mat-icon>{{ 'photos.undo' | t }}</button>
          <button mat-button type="button" (click)="gallery.click()"><mat-icon>swap_horiz</mat-icon>{{ 'photos.change' | t }}</button>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button color="accent" type="button" [disabled]="!loaded() || busy()" (click)="upload()"><mat-icon>cloud_upload</mat-icon>{{ 'photos.upload' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .pick { text-align: center; padding: 22px 8px 8px; color: var(--kg-text); }
    .pick .big { font-size: 56px; width: 88px; height: 88px; line-height: 88px; border-radius: 50%; background: var(--kg-saffron-soft); color: var(--kg-saffron); margin-bottom: 12px; }
    .stage { position: relative; border-radius: 12px; overflow: hidden; background: #0f172a; margin: 4px auto 0; }
    canvas { display: block; width: 100%; height: auto; touch-action: none; cursor: crosshair; }
    .sel { position: absolute; border: 2px dashed var(--kg-saffron); background: rgba(255, 122, 0, .18); pointer-events: none; }
    .hint { display: flex; gap: 6px; align-items: center; font-size: .85rem; color: var(--kg-muted); margin: 10px 0; }
    .hint .material-icons { color: var(--kg-saffron); font-size: 20px; }
  `],
})
export class PhotoEditorComponent implements OnDestroy {
  readonly data = inject<{ vehicleId: string; slot: PhotoSlot }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<PhotoEditorComponent>);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly i18n = inject(I18nService);
  @ViewChild('canvas', { static: true }) private canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly slotIcon = SLOT_ICONS[this.data.slot];
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly blurs = signal<Rect[]>([]);
  /** Selection box in CSS pixels relative to the stage, while dragging. */
  readonly drag = signal<Rect | null>(null);
  /** Keeps tall photos within 60% of the screen height without distorting them. */
  readonly stageMax = signal('100%');
  private source: ImageBitmap | HTMLImageElement | null = null;
  private start: { x: number; y: number } | null = null;

  async onFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.source = await this.decode(file);
      this.blurs.set([]);
      const c = this.canvasRef.nativeElement;
      const w = this.source.width, h = this.source.height;
      const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      this.stageMax.set(`min(100%, calc(60vh * ${(c.width / c.height).toFixed(3)}))`);
      this.render();
      this.loaded.set(true);
    } catch {
      this.notify.info(this.i18n.t('photos.readError'));
    }
  }

  /** createImageBitmap applies the EXIF rotation; <img> is the fallback for older browsers. */
  private async decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
    if ('createImageBitmap' in window) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall through */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private render(): void {
    const c = this.canvasRef.nativeElement;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(this.source!, 0, 0, c.width, c.height);
    for (const r of this.blurs()) this.pixelate(ctx, r);
  }

  /** Strong mosaic: shrink the area to a few blocks and scale it back without smoothing (irreversible). */
  private pixelate(ctx: CanvasRenderingContext2D, r: Rect): void {
    const block = Math.max(10, Math.round(Math.max(r.w, r.h) / 10));
    const sw = Math.max(1, Math.round(r.w / block)), sh = Math.max(1, Math.round(r.h / block));
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    tmp.getContext('2d')!.drawImage(ctx.canvas, r.x, r.y, r.w, r.h, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, sw, sh, r.x, r.y, r.w, r.h);
    ctx.imageSmoothingEnabled = true;
  }

  private point(ev: PointerEvent) {
    const box = this.canvasRef.nativeElement.getBoundingClientRect();
    return { x: Math.min(Math.max(ev.clientX - box.left, 0), box.width), y: Math.min(Math.max(ev.clientY - box.top, 0), box.height), box };
  }

  down(ev: PointerEvent): void {
    if (!this.loaded()) return;
    (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
    const p = this.point(ev);
    this.start = { x: p.x, y: p.y };
    this.drag.set({ x: p.x, y: p.y, w: 0, h: 0 });
  }

  move(ev: PointerEvent): void {
    if (!this.start) return;
    const p = this.point(ev);
    this.drag.set({ x: Math.min(p.x, this.start.x), y: Math.min(p.y, this.start.y), w: Math.abs(p.x - this.start.x), h: Math.abs(p.y - this.start.y) });
  }

  up(): void {
    const d = this.drag();
    this.start = null;
    this.drag.set(null);
    if (!d || d.w < 8 || d.h < 8) return;
    const c = this.canvasRef.nativeElement;
    const k = c.width / c.getBoundingClientRect().width; // CSS px → canvas px
    this.blurs.update((b) => [...b, { x: Math.round(d.x * k), y: Math.round(d.y * k), w: Math.round(d.w * k), h: Math.round(d.h * k) }]);
    this.render();
  }

  undo(): void {
    this.blurs.update((b) => b.slice(0, -1));
    this.render();
  }

  upload(): void {
    this.busy.set(true);
    this.canvasRef.nativeElement.toBlob((blob) => {
      if (!blob) return void (this.busy.set(false), this.notify.info(this.i18n.t('photos.readError')));
      this.api.uploadPhoto(this.data.vehicleId, this.data.slot, blob).subscribe({
        next: (v) => (this.notify.success('photos.uploaded'), this.ref.close(v)),
        error: (e) => (this.busy.set(false), this.notify.error(e)),
      });
    }, 'image/jpeg', 0.9);
  }

  ngOnDestroy(): void {
    if (this.source && 'close' in this.source) this.source.close();
  }
}
