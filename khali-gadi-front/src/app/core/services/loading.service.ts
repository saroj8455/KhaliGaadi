import { HttpContextToken } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

/** Set on a request to keep the global loader hidden (autocomplete, background refreshes). */
export const SKIP_LOADER = new HttpContextToken<boolean>(() => false);
/** Per-request timeout in ms (default 45 s). Uploads use a longer one. */
export const REQUEST_TIMEOUT = new HttpContextToken<number>(() => 45_000);

export type LoadingStage = 'normal' | 'slow' | 'verySlow';

/** Show the overlay only if a call is still running after this delay (avoids flicker on fast calls). */
const SHOW_AFTER_MS = 350;
const SLOW_AFTER_MS = 8_000;
const VERY_SLOW_AFTER_MS = 20_000;

/** Counts in-flight API calls and drives the global loader. The loading interceptor calls begin()/end(). */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  readonly visible = signal(false);
  readonly stage = signal<LoadingStage>('normal');
  /** Emits when the user presses Cancel; the interceptor fails every tracked request with CANCELLED. */
  readonly cancel$ = new Subject<void>();

  private active = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  begin(): void {
    if (this.active++ > 0) return;
    this.timers = [
      setTimeout(() => this.visible.set(true), SHOW_AFTER_MS),
      setTimeout(() => this.stage.set('slow'), SLOW_AFTER_MS),
      setTimeout(() => this.stage.set('verySlow'), VERY_SLOW_AFTER_MS),
    ];
  }

  end(): void {
    if (this.active === 0 || --this.active > 0) return;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.visible.set(false);
    this.stage.set('normal');
  }

  cancelAll(): void {
    this.cancel$.next();
  }
}
