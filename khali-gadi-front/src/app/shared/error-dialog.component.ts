import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../core/i18n/t.pipe';

export interface ErrorDialogData {
  title: string;
  message: string;
  /** Extra specifics from the server (e.g. which field is wrong), shown smaller. */
  detail?: string;
  icon: string;
  tone: 'warn' | 'danger';
}

/** One-button (OK) dialog that explains an error in plain language. Opened by NotifyService.error(). */
@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule, TPipe],
  template: `
    <div class="wrap" role="alertdialog" aria-labelledby="kg-err-title" aria-describedby="kg-err-msg">
      <div class="icon" [class.danger]="data.tone === 'danger'" aria-hidden="true"><mat-icon>{{ data.icon }}</mat-icon></div>
      <h2 id="kg-err-title" class="title">{{ data.title }}</h2>
      <p id="kg-err-msg" class="msg">{{ data.message }}</p>
      @if (data.detail) {
        <p class="detail"><span class="label">{{ 'errors.details' | t }}:</span> {{ data.detail }}</p>
      }
      <mat-dialog-actions align="center" class="actions">
        <button mat-flat-button color="primary" mat-dialog-close cdkFocusInitial class="ok">{{ 'common.ok' | t }}</button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .wrap { padding: 26px 26px 18px; text-align: center; }
    .icon { width: 60px; height: 60px; margin: 0 auto 14px; border-radius: 50%; display: grid; place-items: center;
            background: var(--kg-saffron-soft); color: var(--kg-saffron); }
    .icon.danger { background: #fdecec; color: #c62828; }
    .icon mat-icon { font-size: 30px; width: 30px; height: 30px; }
    .title { margin: 0 0 8px; font-size: 1.2rem; font-weight: 800; color: var(--kg-navy); letter-spacing: -.02em; }
    .msg { margin: 0; color: var(--kg-text); line-height: 1.5; }
    .detail { margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; background: var(--kg-bg); color: var(--kg-muted);
              font-size: .85rem; line-height: 1.45; text-align: left; word-break: break-word; }
    .label { font-weight: 600; color: var(--kg-text); }
    .actions { padding: 18px 0 0; min-height: 0; }
    .ok { min-width: 120px; border-radius: 20px; }
  `],
})
export class ErrorDialogComponent {
  readonly data = inject<ErrorDialogData>(MAT_DIALOG_DATA);
}
