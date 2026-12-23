import { Routes } from '@angular/router';
import { authGuard, guestGuard, mfaChallengeGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'mfa-verify',
    canActivate: [mfaChallengeGuard],
    loadComponent: () => import('./features/auth/mfa-verify/mfa-verify.component').then((m) => m.MfaVerifyComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'cfdi/upload',
        loadComponent: () =>
          import('./features/cfdi-upload/cfdi-upload-page.component').then((m) => m.CfdiUploadPageComponent),
      },
      {
        path: 'security',
        loadComponent: () =>
          import('./features/security-settings/security-settings.component').then((m) => m.SecuritySettingsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
