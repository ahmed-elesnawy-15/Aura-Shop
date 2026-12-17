
import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('manager_token');
  const apiUrl = new URL(environment.apiUrl, location.origin);
  const requestUrl = new URL(req.url, location.origin);
  const apiPath = apiUrl.pathname.replace(/\/+$/, '');
  const isApiRequest =
    requestUrl.origin === apiUrl.origin &&
    (apiPath === '' ||
      requestUrl.pathname === apiPath ||
      requestUrl.pathname.startsWith(`${apiPath}/`));

  if (token && isApiRequest) {
    const authenticatedRequest = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });

    return next(authenticatedRequest);
  }

  return next(req);
};
