import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Protege rutas privadas: restaura la sesión con el refresh token o manda a /login. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(
    map((ok) => (ok ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }))),
  );
};

/** Evita mostrar login/registro a usuarios ya autenticados. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(map((ok) => (ok ? router.createUrlTree(['/dashboard']) : true)));
};

/** La verificación MFA solo es accesible tras un login que devolvió un desafío. */
export const mfaChallengeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.mfaChallengeToken() ? true : router.createUrlTree(['/login']);
};
