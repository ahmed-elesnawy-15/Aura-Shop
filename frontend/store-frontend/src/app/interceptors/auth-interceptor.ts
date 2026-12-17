
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('manager_token');
  const router = inject(Router);
  const apiUrl = new URL(environment.apiUrl, location.origin);
  const requestUrl = new URL(req.url, location.origin);
  const apiPath = apiUrl.pathname.replace(/\/+$/, '');
  const isApiRequest =
    requestUrl.origin === apiUrl.origin &&
    (apiPath === '' ||
      requestUrl.pathname === apiPath ||
      requestUrl.pathname.startsWith(`${apiPath}/`));
  const isLoginRequest = requestUrl.pathname.endsWith('/auth/login');

  const authenticatedRequest =
    token && isApiRequest
      ? req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
        })
      : req;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (
        isApiRequest &&
        !isLoginRequest &&
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {
        localStorage.removeItem('manager_token');
        void router.navigate(['/manager/login'], {
          queryParams: { reason: 'session-expired' },
        });
      }

      return throwError(() => error);
    }),
  );
};
