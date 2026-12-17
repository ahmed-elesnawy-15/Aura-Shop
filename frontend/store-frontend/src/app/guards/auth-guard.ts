
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    return true;
  }

  const sessionExpired = Boolean(auth.getToken());
  if (sessionExpired) {
    auth.logout();
    return router.createUrlTree(['/manager/login'], {
      queryParams: { reason: 'session-expired' },
    });
  }

  return router.createUrlTree(['/manager/login']);
};
