import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Injectable, Injector, NgZone, inject } from '@angular/core';
import { NotifyService } from './services/notify.service';

/**
 * Catches API errors that a screen did not handle itself (a subscribe() without an error callback)
 * and shows them in the error dialog. Everything else goes to the default handler (console).
 */
@Injectable()
export class GlobalErrorHandler extends ErrorHandler {
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);

  override handleError(error: unknown): void {
    const err = (error as { rejection?: unknown })?.rejection ?? error;
    if (err instanceof HttpErrorResponse) {
      // NotifyService is resolved lazily: it needs MatDialog, which must not be created during bootstrap.
      this.zone.run(() => this.injector.get(NotifyService).error(err));
      return;
    }
    super.handleError(error);
  }
}
