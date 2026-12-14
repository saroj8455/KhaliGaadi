import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { I18nService } from '../i18n/i18n.service';

/** Toasts + consistent API error handling. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly snack = inject(MatSnackBar);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);

  success(key: string, params?: Record<string, string | number>): void {
    this.snack.open(this.i18n.t(key, params), '✓', { duration: 3500, panelClass: 'kg-snack-success' });
  }

  info(message: string): void {
    this.snack.open(message, undefined, { duration: 3500 });
  }

  /** Shows the best message for an API error. Handles PROFILE_INCOMPLETE by sending the user to their profile. */
  error(err: unknown): void {
    const e = err as HttpErrorResponse;
    if (e?.error?.code === 'PROFILE_INCOMPLETE') {
      this.snack.open(this.i18n.t('profile.incomplete'), undefined, { duration: 5000 });
      this.router.navigate(['/profile'], { queryParams: { next: this.router.url } });
      return;
    }
    this.snack.open(this.message(err), this.i18n.t('common.close'), { duration: 6000, panelClass: 'kg-snack-error' });
  }

  message(err: unknown): string {
    const e = err as HttpErrorResponse;
    if (e?.status === 0) return this.i18n.t('errors.network');
    const detail = e?.error?.details?.[0]?.message;
    return detail || e?.error?.message || this.i18n.t('errors.generic');
  }

  /** Field-level errors from a 400 response: { field: message }. */
  fieldErrors(err: unknown): Record<string, string> {
    const out: Record<string, string> = {};
    for (const d of (err as HttpErrorResponse)?.error?.details ?? []) if (d?.field) out[d.field] = d.message;
    return out;
  }
}
