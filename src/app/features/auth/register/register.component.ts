import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '../../../core/services/auth.service';
import { extractErrorMessage } from '../../../core/services/api-error';

/** Misma política que la API: 10+ caracteres con mayúsculas, minúsculas y números. */
export function passwordPolicy(control: AbstractControl): ValidationErrors | null {
  const v = (control.value as string) ?? '';
  return v.length >= 10 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) ? null : { policy: true };
}

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule, PasswordModule, MessageModule],
  template: `
    <div class="auth-page">
      <form class="auth-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h1><i class="pi pi-user-plus"></i> Crear cuenta</h1>
        <p class="auth-subtitle">Tus CFDI quedan aislados y protegidos con tu cuenta</p>

        @if (error()) {
          <p-message severity="error" styleClass="mb-3">{{ error() }}</p-message>
        }

        <div class="form-field">
          <label for="fullName">Nombre completo</label>
          <input pInputText id="fullName" formControlName="fullName" autocomplete="name" fluid />
        </div>
        <div class="form-field">
          <label for="email">Correo electrónico</label>
          <input pInputText id="email" type="email" formControlName="email" autocomplete="username" fluid />
        </div>
        <div class="form-field">
          <label for="password">Contraseña</label>
          <p-password inputId="password" formControlName="password" [toggleMask]="true" [feedback]="false" autocomplete="new-password" fluid />
          <small [class.field-error]="form.controls.password.dirty && form.controls.password.hasError('policy')">
            Mínimo 10 caracteres, con mayúsculas, minúsculas y números.
          </small>
        </div>
        <div class="form-field">
          <label for="confirm">Confirmar contraseña</label>
          <p-password inputId="confirm" formControlName="confirm" [toggleMask]="true" [feedback]="false" autocomplete="new-password" fluid />
          @if (form.controls.confirm.dirty && form.hasError('mismatch')) {
            <small class="field-error">Las contraseñas no coinciden.</small>
          }
        </div>

        <p-button type="submit" label="Registrarme" [loading]="loading()" [disabled]="form.invalid" fluid />
        <p class="auth-footer">¿Ya tienes cuenta? <a routerLink="/login">Inicia sesión</a></p>
      </form>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = this.fb.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      password: ['', [Validators.required, passwordPolicy]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);

    const { fullName, email, password } = this.form.getRawValue();
    this.auth.register({ fullName, email, password }).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (err) => {
        this.loading.set(false);
        this.error.set(extractErrorMessage(err, 'No fue posible completar el registro.'));
      },
    });
  }
}
