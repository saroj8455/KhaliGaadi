import { Component, HostListener, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../core/i18n/t.pipe';
import { PhotoSlot } from '../core/models';

export interface ViewerPhoto { slot: PhotoSlot; src: string }

/** Full-screen photo tour: swipe / arrow keys / buttons, with the slot name ("Front", "Cargo area"…). */
@Component({
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TPipe],
  template: `
    <div class="viewer" (pointerdown)="startX = $event.clientX" (pointerup)="swipe($event.clientX)">
      <div class="top">
        <span class="label">{{ 'photos.slot.' + current().slot | t }} <span class="count">{{ index() + 1 }} / {{ data.photos.length }}</span></span>
        <button mat-icon-button (click)="ref.close()" [attr.aria-label]="'common.close' | t"><mat-icon>close</mat-icon></button>
      </div>
      <img [src]="current().src" [alt]="'photos.slot.' + current().slot | t" draggable="false" />
      @if (data.photos.length > 1) {
        <button mat-icon-button class="nav prev" (click)="go(-1)" [attr.aria-label]="'photos.prev' | t"><mat-icon>chevron_left</mat-icon></button>
        <button mat-icon-button class="nav next" (click)="go(1)" [attr.aria-label]="'photos.next' | t"><mat-icon>chevron_right</mat-icon></button>
        <div class="dots">
          @for (p of data.photos; track p.slot; let i = $index) {
            <button class="dot" [class.on]="i === index()" (click)="index.set(i)" [attr.aria-label]="'photos.slot.' + p.slot | t"></button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; height: 100dvh; }
    .viewer { position: relative; width: 100%; height: 100dvh; overflow: hidden; background: #0b1226; display: grid; place-items: center; user-select: none; touch-action: pan-y; }
    img { max-width: calc(100% - 120px); max-height: calc(100dvh - 130px); object-fit: contain; border-radius: 8px; }
    @media (max-width: 600px) { img { max-width: 100%; } }
    .top { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 10px 10px 10px 18px; color: #fff; z-index: 2;
           background: linear-gradient(rgba(0,0,0,.45), transparent); }
    .top button, .nav { color: #fff; }
    .label { font-weight: 700; font-size: 1.05rem; } .count { opacity: .7; font-weight: 500; margin-left: 8px; font-size: .9rem; }
    .nav { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(255,255,255,.12) !important; }
    .prev { left: 10px; } .next { right: 10px; }
    .dots { position: absolute; bottom: 22px; display: flex; gap: 8px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; border: 0; background: rgba(255,255,255,.4); padding: 0; cursor: pointer; }
    .dot.on { background: var(--kg-saffron); width: 22px; border-radius: 5px; }
  `],
})
export class PhotoViewerComponent {
  readonly data = inject<{ photos: ViewerPhoto[]; index?: number }>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<PhotoViewerComponent>);
  readonly index = signal(this.data.index ?? 0);
  startX = 0;

  current(): ViewerPhoto {
    return this.data.photos[this.index()];
  }

  go(step: number): void {
    const n = this.data.photos.length;
    this.index.set((this.index() + step + n) % n);
  }

  swipe(endX: number): void {
    const dx = endX - this.startX;
    if (Math.abs(dx) > 50) this.go(dx < 0 ? 1 : -1);
  }

  @HostListener('document:keydown', ['$event'])
  key(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight') this.go(1);
    else if (e.key === 'ArrowLeft') this.go(-1);
  }

  /** Standard way to open it full screen. */
  static config(photos: ViewerPhoto[], index = 0) {
    return { data: { photos, index }, width: '100vw', height: '100dvh', maxWidth: '100vw', maxHeight: '100dvh', panelClass: 'kg-viewer-panel', autoFocus: false };
  }
}
