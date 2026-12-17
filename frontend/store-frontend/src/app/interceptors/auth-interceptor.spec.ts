import { TestBed } from '@angular/core/testing';
import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { authInterceptor } from './auth-interceptor';

describe('authInterceptor', () => {
  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => authInterceptor(req, next));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    localStorage.setItem('manager_token', 'manager-token');
  });

  afterEach(() => {
    localStorage.removeItem('manager_token');
  });

  it('should be created', () => {
    expect(interceptor).toBeTruthy();
  });

  it('only attaches the token to requests under the configured API URL', () => {
    let apiRequest: HttpRequest<unknown> | undefined;
    let externalRequest: HttpRequest<unknown> | undefined;
    let sameOriginNonApiRequest: HttpRequest<unknown> | undefined;
    const next: HttpHandlerFn = (request) => {
      if (request.url.startsWith('/api/')) {
        apiRequest = request;
      } else if (request.url.startsWith('/')) {
        sameOriginNonApiRequest = request;
      } else {
        externalRequest = request;
      }

      return of(new HttpResponse());
    };

    interceptor(new HttpRequest('GET', '/api/orders'), next);
    interceptor(new HttpRequest('GET', 'https://example.com/api/orders'), next);
    interceptor(new HttpRequest('GET', '/assets/logo.svg'), next);

    expect(apiRequest?.headers.get('Authorization')).toBe(
      'Bearer manager-token',
    );
    expect(externalRequest?.headers.has('Authorization')).toBe(false);
    expect(sameOriginNonApiRequest?.headers.has('Authorization')).toBe(false);
  });

  it('clears the token and redirects on an API 401', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const error = await new Promise<HttpErrorResponse>((resolve, reject) => {
      interceptor(
        new HttpRequest('GET', '/api/manager/orders'),
        () =>
          throwError(
            () =>
              new HttpErrorResponse({
                status: 401,
                statusText: 'Unauthorized',
              }),
          ),
      ).subscribe({
        error: (requestError: HttpErrorResponse) => resolve(requestError),
        complete: () => reject(new Error('Expected the request to fail.')),
      });
    });

    expect(error.status).toBe(401);
    expect(localStorage.getItem('manager_token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/manager/login'], {
      queryParams: { reason: 'session-expired' },
    });
  });

  it('does not redirect for invalid manager credentials', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await new Promise<void>((resolve) => {
      interceptor(
        new HttpRequest('POST', '/api/auth/login', null),
        () =>
          throwError(
            () =>
              new HttpErrorResponse({
                status: 401,
                statusText: 'Unauthorized',
              }),
          ),
      ).subscribe({
        error: () => resolve(),
      });
    });

    expect(localStorage.getItem('manager_token')).toBe('manager-token');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
