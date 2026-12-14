import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { I18nService } from '../i18n/i18n.service';
import { ErrorDialogComponent, ErrorDialogData } from '../../shared/error-dialog.component';

/** Toasts for success, and a Material dialog (OK) with a human-readable message for every API failure. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private openError: MatDialogRef<ErrorDialogComponent> | null = null;

  success(key: string, params?: Record<string, string | number>): void {
    this.snack.open(this.i18n.t(key, params), '✓', { duration: 3500, panelClass: 'kg-snack-success' });
  }

  info(message: string): void {
    this.snack.open(message, undefined, { duration: 3500 });
  }

  /**
   * Explains an API error in an OK dialog. PROFILE_INCOMPLETE sends the user to their profile instead,
   * a user-cancelled request only shows a short toast, and only one error dialog is open at a time.
   */
  error(err: unknown): void {
    const e = err as HttpErrorResponse;
    if (e?.error?.code === 'CANCELLED') {
      this.info(this.i18n.t('errors.cancelled'));
      return;
    }
    if (e?.error?.code === 'PROFILE_INCOMPLETE') {
      this.snack.open(this.i18n.t('profile.incomplete'), undefined, { duration: 5000 });
      this.router.navigate(['/profile'], { queryParams: { next: this.router.url } });
      return;
    }
    if (this.openError) return; // several calls failing together → one dialog

    const data = this.describe(err);
    this.openError = this.dialog.open(ErrorDialogComponent, { data, width: '420px', maxWidth: 'calc(100vw - 32px)', autoFocus: 'first-tabbable', restoreFocus: true });
    this.openError.afterClosed().subscribe(() => {
      this.openError = null;
      if (e?.status === 401 && !this.router.url.startsWith('/login')) {
        this.router.navigate(['/login'], { queryParams: { next: this.router.url } });
      }
    });
  }

  /** Title + plain-language message (+ optional server detail) for an error, in the current language. */
  describe(err: unknown): ErrorDialogData {
    const e = err as HttpErrorResponse;
    const t = (k: string) => this.i18n.t(k);
    const server = this.serverDetail(e);
    const status = e?.status;

    if (status === 0 && e?.error?.code === 'TIMEOUT') return { title: t('errors.timeoutTitle'), message: t('errors.timeout'), icon: 'hourglass_bottom', tone: 'warn' };
    if (status === 0) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      return { title: t('errors.networkTitle'), message: t(offline ? 'errors.offline' : 'errors.network'), icon: 'wifi_off', tone: 'warn' };
    }
    switch (status) {
      case 400:
      case 422: return { title: t('errors.badRequestTitle'), message: t('errors.badRequest'), detail: server, icon: 'edit_note', tone: 'warn' };
      case 401: return { title: t('errors.sessionTitle'), message: t('errors.session'), icon: 'lock_clock', tone: 'warn' };
      case 403: return { title: t('errors.forbiddenTitle'), message: t('errors.forbidden'), detail: server, icon: 'block', tone: 'danger' };
      case 404: return { title: t('errors.notFoundTitle'), message: t('errors.notFound'), detail: server, icon: 'search_off', tone: 'warn' };
      case 409: return { title: t('errors.conflictTitle'), message: t('errors.conflict'), detail: server, icon: 'sync_problem', tone: 'warn' };
      case 413: return { title: t('errors.tooLargeTitle'), message: t('errors.tooLarge'), icon: 'file_present', tone: 'warn' };
      case 429: return { title: t('errors.rateTitle'), message: t('errors.rate'), detail: server, icon: 'timer', tone: 'warn' };
      case 502:
      case 503:
      case 504: return { title: t('errors.unavailableTitle'), message: t('errors.unavailable'), icon: 'cloud_off', tone: 'danger' };
    }
    if (status >= 500) return { title: t('errors.serverTitle'), message: t('errors.server'), icon: 'error_outline', tone: 'danger' };
    return { title: t('errors.genericTitle'), message: t('errors.generic'), detail: server, icon: 'error_outline', tone: 'danger' };
  }

  /** One-line message for inline display (login form). */
  message(err: unknown): string {
    const e = err as HttpErrorResponse;
    if (e?.status === 0) return this.i18n.t(e?.error?.code === 'TIMEOUT' ? 'errors.timeout' : 'errors.network');
    if (e?.status >= 500) return this.i18n.t('errors.server');
    return this.serverDetail(e) || this.i18n.t('errors.generic');
  }

  /** Field-level errors from a 400 response: { field: message }. */
  fieldErrors(err: unknown): Record<string, string> {
    const out: Record<string, string> = {};
    for (const d of (err as HttpErrorResponse)?.error?.details ?? []) if (d?.field) out[d.field] = d.message;
    return out;
  }

  /** The useful, human part of a 4xx server message (validation details, "Trip not found"…); never 5xx internals. */
  private serverDetail(e: HttpErrorResponse | undefined): string | undefined {
    if (!e || e.status < 400 || e.status >= 500) return undefined;
    const details = Array.isArray(e.error?.details) ? e.error.details.map((d: { message?: string }) => d?.message).filter(Boolean) : [];
    if (details.length) return [...new Set(details)].slice(0, 3).join(' · ');
    const msg: unknown = e.error?.message;
    if (typeof msg !== 'string' || !msg || /^Route not found|^Validation failed$|^Internal/i.test(msg)) return undefined;
    return msg;
  }
}
