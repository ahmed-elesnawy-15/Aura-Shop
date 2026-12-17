import { TestBed } from '@angular/core/testing';
import {
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { of } from 'rxjs';
import { authInterceptor } from './auth-interceptor';

describe('authInterceptor', () => {
  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => authInterceptor(req, next));

  beforeEach(() => {
    TestBed.configureTestingModule({});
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
});
