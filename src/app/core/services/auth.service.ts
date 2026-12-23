import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  LoginRequest,
  LoginResponse,
  MfaConfirmResponse,
  MfaDisableRequest,
  MfaSetupResponse,
  RegisterRequest,
  UserInfo,
} from '../models/auth.models';

const REFRESH_TOKEN_KEY = 'nomina.refreshToken';

/**
 * Sesión: el access token (corta duración) vive solo en memoria; el refresh token se
 * persiste en localStorage para sobrevivir a recargas y se rota en cada renovación.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly base = `${environment.apiUrl}/auth`;

  readonly accessToken = signal<string | null>(null);
  readonly user = signal<UserInfo | null>(null);
  readonly isAuthenticated = computed(() => this.accessToken() !== null);

  /** Token temporal emitido por login cuando el usuario tiene MFA; solo en memoria. */
  readonly mfaChallengeToken = signal<string | null>(null);

  private refreshInFlight$: Observable<AuthResponse> | null = null;

  // ---------------------------------------------------------------- login / registro

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.base}/register`, request)
      .pipe(tap((r) => this.setSession(r)));
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/login`, request).pipe(
      tap((r) => {
        if (r.requiresMfa) {
          this.mfaChallengeToken.set(r.mfaChallengeToken);
        } else if (r.accessToken && r.refreshToken && r.user) {
          this.setSession({
            accessToken: r.accessToken,
            refreshToken: r.refreshToken,
            expiresInSeconds: r.expiresInSeconds ?? 0,
            tokenType: r.tokenType ?? 'Bearer',
            user: r.user,
          });
        }
      }),
    );
  }

  verifyMfa(code: string): Observable<AuthResponse> {
    const token = this.mfaChallengeToken();
    if (!token) return throwError(() => new Error('No hay un desafío MFA activo.'));

    return this.http
      .post<AuthResponse>(`${this.base}/verify-mfa`, { mfaChallengeToken: token, code })
      .pipe(
        tap((r) => {
          this.mfaChallengeToken.set(null);
          this.setSession(r);
        }),
      );
  }

  // ---------------------------------------------------------------- renovación de sesión

  /** Renueva tokens; varias llamadas concurrentes comparten una sola petición. */
  refresh(): Observable<AuthResponse> {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      this.clearSession();
      return throwError(() => new Error('Sin refresh token.'));
    }

    this.refreshInFlight$ ??= this.http
      .post<AuthResponse>(`${this.base}/refresh`, { refreshToken })
      .pipe(
        tap((r) => this.setSession(r)),
        catchError((err) => {
          this.clearSession();
          return throwError(() => err);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    return this.refreshInFlight$;
  }

  /** Para guards: true si hay sesión activa o se pudo restaurar con el refresh token. */
  ensureSession(): Observable<boolean> {
    if (this.accessToken()) return of(true);
    if (!localStorage.getItem(REFRESH_TOKEN_KEY)) return of(false);
    return this.refresh().pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  logout(): void {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      // Revoca el token en el servidor; si falla igual se cierra localmente.
      this.http.post(`${this.base}/logout`, { refreshToken }).pipe(catchError(() => of(null))).subscribe();
    }
    this.clearSession();
    void this.router.navigate(['/login']);
  }

  /** La renovación falló: se limpia la sesión y se envía al login. */
  handleSessionExpired(): void {
    this.clearSession();
    void this.router.navigate(['/login'], { queryParams: { expired: 1 } });
  }

  // ---------------------------------------------------------------- MFA

  setupMfa(): Observable<MfaSetupResponse> {
    return this.http.post<MfaSetupResponse>(`${this.base}/mfa/setup`, {});
  }

  confirmMfa(code: string): Observable<MfaConfirmResponse> {
    return this.http
      .post<MfaConfirmResponse>(`${this.base}/mfa/confirm`, { code })
      .pipe(tap(() => this.patchUser({ mfaEnabled: true })));
  }

  disableMfa(request: MfaDisableRequest): Observable<void> {
    return this.http
      .post<void>(`${this.base}/mfa/disable`, request)
      .pipe(tap(() => this.patchUser({ mfaEnabled: false })));
  }

  // ---------------------------------------------------------------- internos

  private setSession(r: AuthResponse): void {
    this.accessToken.set(r.accessToken);
    this.user.set(r.user);
    localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
  }

  private clearSession(): void {
    this.accessToken.set(null);
    this.user.set(null);
    this.mfaChallengeToken.set(null);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  }

  private patchUser(patch: Partial<UserInfo>): void {
    this.user.update((u) => (u ? { ...u, ...patch } : u));
  }
}
