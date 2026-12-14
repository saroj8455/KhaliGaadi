import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './services/auth.service';

/** Adds the Bearer token to API calls and transparently refreshes it once on 401. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const auth = inject(AuthService);
  const isAuthCall = req.url.startsWith(`${environment.apiUrl}/auth/`);
  if (isAuthCall) return next(req.clone({ withCredentials: true }));

  const withToken = (r: HttpRequest<unknown>) => {
    const token = auth.token();
    return token ? r.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : r;
  };

  return next(withToken(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && auth.token()) {
        return auth.refresh().pipe(switchMap((ok) => (ok ? next(withToken(req)) : throwError(() => err))));
      }
      return throwError(() => err);
    })
  );
};
