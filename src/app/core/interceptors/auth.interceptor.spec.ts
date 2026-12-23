import { provideHttpClient, withInterceptors, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

const user = { id: '1', email: 'a@b.com', fullName: 'Ana', mfaEnabled: false };
const auth = (t: string, r = 'r2') => ({ accessToken: t, refreshToken: r, expiresInSeconds: 900, tokenType: 'Bearer', user });

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AuthService);
  });

  afterEach(() => ctrl.verify());

  it('adjunta el Bearer a las peticiones de la API', () => {
    service.accessToken.set('tok');
    http.get('/api/dashboard/filters').subscribe();
    expect(ctrl.expectOne('/api/dashboard/filters').request.headers.get('Authorization')).toBe('Bearer tok');
  });

  it('no adjunta Bearer en endpoints públicos de auth', () => {
    service.accessToken.set('tok');
    http.post('/api/auth/login', {}).subscribe();
    expect(ctrl.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
  });

  it('ante 401 de token renueva una vez y reintenta con el nuevo token', () => {
    localStorage.setItem('nomina.refreshToken', 'r1');
    service.accessToken.set('viejo');
    let result: unknown;
    http.get('/api/cfdi').subscribe((r) => (result = r));

    ctrl.expectOne('/api/cfdi').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/auth/refresh').flush(auth('nuevo'));
    const retry = ctrl.expectOne('/api/cfdi');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer nuevo');
    retry.flush({ ok: true });

    expect(result).toEqual({ ok: true });
    expect(localStorage.getItem('nomina.refreshToken')).toBe('r2');
  });

  it('varios 401 simultáneos comparten una sola renovación', () => {
    localStorage.setItem('nomina.refreshToken', 'r1');
    http.get('/api/a').subscribe();
    http.get('/api/b').subscribe();
    ctrl.expectOne('/api/a').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/b').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/auth/refresh').flush(auth('nuevo'));
    ctrl.expectOne('/api/a').flush({});
    ctrl.expectOne('/api/b').flush({});
  });

  it('un 401 de negocio (con detail) no renueva ni cierra la sesión', () => {
    service.accessToken.set('tok');
    let status = 0;
    http.post('/api/auth/mfa/disable', {}).subscribe({ error: (e) => (status = e.status) });
    ctrl
      .expectOne('/api/auth/mfa/disable')
      .flush({ detail: 'Credenciales inválidas.' }, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(service.accessToken()).toBe('tok');
  });

  it('si la renovación falla limpia la sesión', () => {
    localStorage.setItem('nomina.refreshToken', 'r1');
    service.accessToken.set('viejo');
    http.get('/api/cfdi').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/cfdi').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/auth/refresh').flush({ detail: 'Refresh token inválido.' }, { status: 401, statusText: 'Unauthorized' });
    expect(service.accessToken()).toBeNull();
    expect(localStorage.getItem('nomina.refreshToken')).toBeNull();
  });
});
