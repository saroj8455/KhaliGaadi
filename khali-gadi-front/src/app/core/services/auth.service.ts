import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, map, of, shareReplay, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, Me } from '../models';
import { I18nService } from '../i18n/i18n.service';

interface Session { accessToken: string; user: Me }

/**
 * Email-OTP auth. Access token lives in memory only; the refresh token is an httpOnly cookie
 * scoped to /api/v1/auth, so a page reload restores the session via /auth/refresh.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly base = `${environment.apiUrl}/auth`;
  private refreshing$: Observable<boolean> | null = null;

  readonly token = signal<string | null>(null);
  readonly user = signal<Me | null>(null);
  readonly isLoggedIn = computed(() => !!this.user());
  readonly isAdmin = computed(() => !!this.user()?.roles.includes('admin'));
  readonly profileComplete = computed(() => !!this.user()?.profileComplete);

  /** Called once at startup (APP_INITIALIZER). Never throws. */
  init(): Promise<unknown> {
    return firstValueFrom(this.refresh().pipe(timeout(8000), catchError(() => of(false))));
  }

  requestOtp(email: string): Observable<{ expiresInSec: number; resendInSec: number }> {
    return this.http.post<ApiResponse<{ expiresInSec: number; resendInSec: number }>>(`${this.base}/otp/request`, { email }).pipe(map((r) => r.data));
  }

  verifyOtp(email: string, code: string): Observable<Me> {
    return this.http
      .post<ApiResponse<Session>>(`${this.base}/otp/verify`, { email, code, language: this.i18n.lang() }, { withCredentials: true })
      .pipe(map((r) => this.setSession(r.data)));
  }

  /** Single in-flight refresh shared by all callers. Emits true when a new token was obtained. */
  refresh(): Observable<boolean> {
    if (!this.refreshing$) {
      this.refreshing$ = this.http.post<ApiResponse<Session>>(`${this.base}/refresh`, {}, { withCredentials: true }).pipe(
        map((r) => !!this.setSession(r.data)),
        catchError(() => {
          this.clear();
          return of(false);
        }),
        finalize(() => (this.refreshing$ = null)),
        shareReplay(1)
      );
    }
    return this.refreshing$;
  }

  setUser(user: Me): void {
    this.user.set(user);
  }

  logout(redirect = true): void {
    this.http.post(`${this.base}/logout`, {}, { withCredentials: true }).pipe(catchError(() => of(null))).subscribe();
    this.clear();
    if (redirect) this.router.navigateByUrl('/');
  }

  clear(): void {
    this.token.set(null);
    this.user.set(null);
  }

  private setSession(s: Session): Me {
    this.token.set(s.accessToken);
    this.user.set(s.user);
    if (s.user.language && s.user.language !== this.i18n.lang()) this.i18n.setLang(s.user.language);
    return s.user;
  }
}
