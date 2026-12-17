import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { vi } from 'vitest';
import { Auth } from '../services/auth';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  let isLoggedIn: ReturnType<typeof vi.fn>;
  let getToken: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>;
  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => authGuard(...guardParameters));

  beforeEach(() => {
    isLoggedIn = vi.fn().mockReturnValue(true);
    getToken = vi.fn().mockReturnValue('expired-token');
    logout = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { isLoggedIn, getToken, logout } },
      ],
    });
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });

  it('redirects when the saved token is expired', () => {
    isLoggedIn.mockReturnValue(false);

    const result = executeGuard(
      {} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot,
    );

    expect(isLoggedIn).toHaveBeenCalled();
    expect(result).toBeInstanceOf(UrlTree);
    if (result instanceof UrlTree) {
      expect(TestBed.inject(Router).serializeUrl(result)).toBe(
        '/manager/login?reason=session-expired',
      );
    }
    expect(logout).toHaveBeenCalled();
  });
});
