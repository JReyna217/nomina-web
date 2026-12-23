import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '../../../core/services/auth.service';
import { extractErrorMessage } from '../../../core/services/api-error';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule, PasswordModule, MessageModule],
  template: `
    <div class="auth-page">
      <form class="auth-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h1><i class="pi pi-wallet"></i> Nómina CFDI</h1>
        <p class="auth-subtitle">Inicia sesión para ver tus recibos de nómina</p>

        @if (expired) {
          <p-message severity="warn" styleClass="mb-3">Tu sesión expiró. Inicia sesión nuevamente.</p-message>
        }
        @if (error()) {
          <p-message severity="error" styleClass="mb-3">{{ error() }}</p-message>
        }

        <div class="form-field">
          <label for="email">Correo electrónico</label>
          <input pInputText id="email" type="email" formControlName="email" autocomplete="username" fluid />
        </div>
        <div class="form-field">
          <label for="password">Contraseña</label>
          <p-password inputId="password" formControlName="password" [feedback]="false" [toggleMask]="true" autocomplete="current-password" fluid />
        </div>

        <p-button type="submit" label="Iniciar sesión" [loading]="loading()" [disabled]="form.invalid" fluid />
        <p class="auth-footer">¿No tienes cuenta? <a routerLink="/register">Regístrate</a></p>
      </form>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly expired = this.route.snapshot.queryParamMap.has('expired');

  submit(): void {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const extras = returnUrl ? { queryParams: { returnUrl } } : {};
        if (res.requiresMfa) void this.router.navigate(['/mfa-verify'], extras);
        else void this.router.navigateByUrl(this.safeReturnUrl(returnUrl));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(extractErrorMessage(err, 'No fue posible iniciar sesión.'));
      },
    });
  }

  /** Solo rutas internas, para evitar redirecciones abiertas. */
  private safeReturnUrl(url: string | null): string {
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard';
  }
}
