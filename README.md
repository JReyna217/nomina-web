# Nomina Web

Aplicación web SPA construida con **Angular 22 (Standalone Components)**, **PrimeNG 21** y **Chart.js** para la carga, gestión y visualización analítica de recibos de nómina CFDI (versiones 3.3 y 4.0) con autenticación y segundo factor (**MFA / TOTP**).

- **Repositorio backend relacionado:** [`nomina-api`](https://github.com/JReyna217/nomina-api)

---

## 1. Objetivo y alcance

Ofrecer una interfaz web responsiva, clara y segura para que cada usuario administre sus propios comprobantes fiscales de nómina, configure la protección de su cuenta con autenticación en dos pasos y analice sus ingresos, percepciones y deducciones de forma visual.

### Alcance funcional
- **Autenticación completa:** pantallas de registro, inicio de sesión y verificación MFA de 6 dígitos (o con código de recuperación de un solo uso).
- **Seguridad / MFA:** activación de TOTP mediante código QR generado en el cliente y clave manual, descarga/copia de códigos de recuperación (mostrados una sola vez) y desactivación confirmada con contraseña + código TOTP.
- **Carga masiva de CFDI:** componente *drag & drop* (`p-fileupload`) disponible tanto como modal desde el botón destacado **"Agregar CFDI"** como en la ruta `/cfdi/upload`, con tabla de resultados por archivo (`Éxito`, `Duplicado`, `Error`).
- **Dashboard analítico:** filtros dinámicos por **Año** y **Empresa emisora (RFC)**, 4 tarjetas KPI (**Ingreso neto total**, **Sueldo promedio mensual**, **Total percepciones**, **Total deducciones**) y gráfico mensual interactivo (barras de percepciones/deducciones + línea de ingreso neto).

---

## 2. Stack tecnológico

| Componente | Tecnología |
| --- | --- |
| Framework | Angular 22 (Standalone Components, Signals, `rxResource`, lazy loading) |
| Lenguaje | TypeScript 6 (modo estricto) |
| UI / Tema | PrimeNG 21 (MIT) + `@primeuix/themes` v2 (preset Aura) + `primeicons` |
| Gráficos | Chart.js 4 (`p-chart`) |
| Códigos QR | `qrcode` (generación local en el navegador para MFA) |
| Gestor de paquetes | `pnpm` (v11.10.0) |
| Pruebas | Vitest + Angular TestBed (`ng test`) |
| Servidor en producción | Nginx sin privilegios (`nginxinc/nginx-unprivileged:1.27-alpine`, puerto `8080`) |

---

## 3. Estructura del proyecto

```text
nomina-web/
├── angular.json
├── package.json
├── proxy.conf.json                  # Proxy /api -> http://localhost:5207 en desarrollo
├── Dockerfile                       # Build multi-etapa (Node 24 + Nginx unprivileged)
├── nginx.conf.template              # Plantilla Nginx (SPA fallback + proxy /api -> API_UPSTREAM)
├── .github/workflows/deploy.yml     # CI/CD (test, build, GHCR y deploy SSH opcional)
└── src/
    ├── styles.scss                  # Estilos globales y reglas responsivas
    ├── environments/
    │   └── environment.ts           # apiUrl: '/api' (mismo origen vía proxy/Nginx)
    └── app/
        ├── app.config.ts            # Providers: router, HttpClient + authInterceptor, PrimeNG Aura
        ├── app.routes.ts            # Rutas públicas y privadas con carga diferida
        ├── core/
        │   ├── guards/              # authGuard, guestGuard, mfaChallengeGuard
        │   ├── interceptors/        # authInterceptor (Bearer JWT + renovación ante 401)
        │   ├── layout/              # MainLayoutComponent (menú superior + modal Agregar CFDI)
        │   ├── models/              # Interfaces TypeScript (auth.models.ts, cfdi.models.ts)
        │   └── services/            # AuthService, CfdiService, DashboardService, api-error.ts
        ├── shared/
        │   ├── components/          # KpiCardComponent
        │   └── utils/               # Formato de moneda MXN, fechas y pipes
        └── features/
            ├── auth/                # login/, register/, mfa-verify/
            ├── security-settings/   # Activación, códigos de respaldo y desactivación de MFA
            ├── cfdi-upload/         # Carga múltiple XML (componente reutilizable + página)
            └── dashboard/           # Filtros, KPIs y gráfico mensual
```

---

## 4. Rutas y flujo de autenticación

### Rutas principales
| Ruta | Guard | Vista |
| --- | --- | --- |
| `/login` | `guestGuard` | Inicio de sesión |
| `/register` | `guestGuard` | Registro de cuenta |
| `/mfa-verify` | `mfaChallengeGuard` | Paso intermedio TOTP / código de recuperación |
| `/dashboard` | `authGuard` | Dashboard analítico |
| `/cfdi/upload` | `authGuard` | Carga masiva de XMLs a página completa |
| `/security` | `authGuard` | Configuración de Seguridad / MFA |

### Manejo de sesión y tokens
- El **access token** (corta duración) y el `mfaChallengeToken` viven únicamente en memoria (signals de `AuthService`).
- El **refresh token** se guarda en `localStorage` (`nomina.refreshToken`) para restaurar sesión tras recargar la página y se rota en cada renovación.
- `authInterceptor` adjunta el encabezado `Authorization: Bearer <token>` a las llamadas hacia `/api` (excepto endpoints públicos de auth). Ante un `401` por token expirado, ejecuta una sola petición de renovación compartida (`shareReplay`) y reintenta las llamadas pendientes; los `401` de negocio (que traen `detail` en el `ProblemDetails`, p. ej. contraseña incorrecta al desactivar MFA) se propagan sin cerrar la sesión.
- `LoginComponent` y `MfaVerifyComponent` validan `returnUrl` para aceptar solo rutas internas y prevenir redirecciones abiertas.

---

## 5. Desarrollo local

### Prerrequisitos
- Node.js 24+
- `pnpm` (`corepack enable` o `npm install -g pnpm@11.10.0`)
- Backend `nomina-api` corriendo en `http://localhost:5207` (configurable en [proxy.conf.json](./proxy.conf.json))

### Comandos
```bash
# Instalar dependencias
pnpm install

# Servidor de desarrollo (http://localhost:4200 con proxy /api -> localhost:5207)
pnpm start

# Ejecutar pruebas unitarias
pnpm exec ng test --no-watch

# Build de producción (salida en dist/nomina-web/browser)
pnpm build
```

> **Nota sobre límites de carga:** `CfdiUploadComponent` valida en cliente `.xml`, `512 KB` por archivo y `50` archivos por lote, alineado con `UploadSettings` de `nomina-api`. Si modificas esos límites en el backend, actualiza las constantes en `src/app/features/cfdi-upload/cfdi-upload.component.ts` y `client_max_body_size` en `nginx.conf.template`.

---

## 6. Docker y CI/CD

### Contenedor y proxy interno
- El `Dockerfile` compila la aplicación en producción y la sirve con `nginxinc/nginx-unprivileged:1.27-alpine` en el **puerto `8080`**.
- `nginx.conf.template` usa `envsubst` al iniciar el contenedor para sustituir `${API_UPSTREAM}` (por defecto `http://nomina-api:8080`), reenviando `/api/` al backend y resolviendo cualquier ruta del router hacia `/index.html`.
- Detrás de un proxy reverso externo con TLS (por ejemplo Nginx con certificados SSL), basta con apuntar el upstream al puerto `8080` del contenedor `nomina-web` y configurar `client_max_body_size 30m;` en el proxy externo.

### GitHub Actions (`.github/workflows/deploy.yml`)
1. **`build-test`:** en cada `push` o `pull_request` a `main`, instala dependencias (`--frozen-lockfile`), ejecuta `ng test --no-watch` y verifica `ng build --configuration production`.
2. **`docker`:** en `push` a `main` o tags `v*`, construye y publica la imagen en `ghcr.io/<owner>/nomina-web`.
3. **`deploy`:** se ejecuta únicamente si está habilitada la variable de repositorio `DEPLOY_ENABLED=true` y configurados los secrets `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `DEPLOY_PATH` (y opcionalmente `SSH_PORT`).

---

## 7. Contribuciones y licencia

Este proyecto se distribuye bajo la **Licencia Apache 2.0** (consulta el archivo [LICENSE](./LICENSE)).

Cualquier desarrollador puede utilizar, adaptar y mejorar esta aplicación conforme a los términos de la licencia. **Todas las mejoras, correcciones de errores o nuevas funcionalidades deberán subirse al repositorio mediante un Pull Request** (creando una rama descriptiva a partir de `main` y verificando que `pnpm exec ng test --no-watch` y `pnpm build` finalicen sin errores).
