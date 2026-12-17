import { TestBed } from '@angular/core/testing';
import { Auth } from './auth';

describe('Auth', () => {
  let service: Auth;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Auth);
    localStorage.removeItem('manager_token');
  });

  afterEach(() => {
    localStorage.removeItem('manager_token');
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('rejects expired JWTs as logged out', () => {
    const expiredPayload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 1 }));
    localStorage.setItem(
      'manager_token',
      `eyJhbGciOiJIUzI1NiJ9.${expiredPayload}.signature`,
    );

    expect(service.isLoggedIn()).toBe(false);
  });

  it('accepts a JWT whose expiry is still in the future', () => {
    const futurePayload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 60 }));
    localStorage.setItem(
      'manager_token',
      `eyJhbGciOiJIUzI1NiJ9.${futurePayload}.signature`,
    );

    expect(service.isLoggedIn()).toBe(true);
  });
});
