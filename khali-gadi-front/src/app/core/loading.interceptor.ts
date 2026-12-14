import { HttpErrorResponse, HttpEvent, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, finalize, throwError, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoadingService, REQUEST_TIMEOUT, SKIP_LOADER } from './services/loading.service';

/** API paths that never show the global loader (startup session restore, logout, city autocomplete, meta). */
const SILENT_PATHS = ['/auth/refresh', '/auth/logout', '/locations', '/meta'];

/** Client-side failures carry status 0 and error.code, so NotifyService can explain them. */
const clientError = (url: string, code: 'TIMEOUT' | 'CANCELLED') =>
  new HttpErrorResponse({ status: 0, statusText: code, url, error: { code } });

/**
 * Outermost interceptor: applies a timeout to every API call and, unless silent, tracks it in the
 * global loader. Pressing Cancel in the loader aborts tracked calls with a CANCELLED error.
 */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const loading = inject(LoadingService);
  const path = req.url.slice(environment.apiUrl.length);
  const silent = req.context.get(SKIP_LOADER) || SILENT_PATHS.some((p) => path.startsWith(p));

  const call$ = next(req).pipe(
    timeout({ each: req.context.get(REQUEST_TIMEOUT), with: () => throwError(() => clientError(req.url, 'TIMEOUT')) })
  );
  if (silent) return call$;

  return new Observable<HttpEvent<unknown>>((subscriber) => {
    loading.begin();
    const call = call$.pipe(finalize(() => loading.end())).subscribe(subscriber);
    const cancel = loading.cancel$.subscribe(() => subscriber.error(clientError(req.url, 'CANCELLED')));
    return () => {
      cancel.unsubscribe();
      call.unsubscribe(); // aborts the fetch if still running
    };
  });
};
