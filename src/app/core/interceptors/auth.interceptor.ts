import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

/** Endpoints de /api/auth que no llevan Bearer ni disparan renovación. */
const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/verify-mfa', '/auth/refresh', '/auth/logout'];

const isPublicAuthUrl = (url: string) => PUBLIC_AUTH_PATHS.some((p) => url.includes(p));

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Adjunta el JWT y, ante un 401 de token (respuesta sin cuerpo ProblemDetails), renueva
 * la sesión una vez y reintenta. Los 401 de negocio (p. ej. contraseña incorrecta al
 * desactivar MFA) traen `detail` y se propagan sin cerrar la sesión.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl) || isPublicAuthUrl(req.url)) {
    return next(req);
  }

  const auth = inject(AuthService);

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((err: unknown) => {
      const isTokenRejection =
        err instanceof HttpErrorResponse && err.status === 401 && !(err.error as { detail?: string } | null)?.detail;

      if (!isTokenRejection) return throwError(() => err);

      return auth.refresh().pipe(
        catchError((refreshErr) => {
          auth.handleSessionExpired();
          return throwError(() => refreshErr);
        }),
        switchMap((r) => next(withToken(req, r.accessToken))),
      );
    }),
  );
};
