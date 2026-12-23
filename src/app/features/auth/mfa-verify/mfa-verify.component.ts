import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputOtpModule } from 'primeng/inputotp';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { AuthService } from '../../../core/services/auth.service';
import { extractErrorMessage } from '../../../core/services/api-error';

@Component({
  selector: 'app-mfa-verify',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, ButtonModule, InputOtpModule, InputTextModule, MessageModule],
  template: `
    <div class="auth-page">
      <form class="auth-card" (ngSubmit)="submit()">
        <h1><i class="pi pi-shield"></i> Verificación en dos pasos</h1>
        @if (useRecovery()) {
          <p class="auth-subtitle">Ingresa uno de tus códigos de recuperación (se usa una sola vez).</p>
        } @else {
          <p class="auth-subtitle">Ingresa el código de 6 dígitos de tu app autenticadora.</p>
        }

        @if (error()) {
          <p-message severity="error" styleClass="mb-3">{{ error() }}</p-message>
        }

        <div class="form-field center">
          @if (useRecovery()) {
            <input pInputText name="recovery" [ngModel]="recoveryCode()" (ngModelChange)="recoveryCode.set($event)"
                   placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="one-time-code" fluid />
          } @else {
            <p-inputotp name="otp" [length]="6" [integerOnly]="true" [ngModel]="otp()" (ngModelChange)="otp.set($event)" />
          }
        </div>

        <p-button type="submit" label="Verificar" [loading]="loading()" [disabled]="!canSubmit()" fluid />
        <p class="auth-footer">
          <a href="#" (click)="toggleRecovery($event)">
            {{ useRecovery() ? 'Usar código de la app' : 'Usar un código de recuperación' }}
          </a>
          · <a routerLink="/login">Volver</a>
        </p>
      </form>
    </div>
  `,
})
export class MfaVerifyComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly otp = signal('');
  readonly recoveryCode = signal('');
  readonly useRecovery = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly canSubmit = computed(() =>
    this.useRecovery() ? this.recoveryCode().trim().length >= 8 : /^\d{6}$/.test(this.otp() ?? ''),
  );

  toggleRecovery(event: Event): void {
    event.preventDefault();
    this.useRecovery.update((v) => !v);
    this.error.set(null);
  }

  submit(): void {
    if (!this.canSubmit() || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);

    const code = this.useRecovery() ? this.recoveryCode().trim() : this.otp();
    this.auth.verifyMfa(code).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/dashboard';
        void this.router.navigateByUrl(safe);
      },
      error: (err) => {
        this.loading.set(false);
        this.otp.set('');
        const expired = err?.status === 401 && /desaf[ií]o/i.test(err?.error?.detail ?? '');
        this.error.set(extractErrorMessage(err, 'Código inválido.'));
        // El desafío dura 5 minutos: si expiró, hay que volver a iniciar sesión.
        if (expired) setTimeout(() => void this.router.navigate(['/login']), 2500);
      },
    });
  }
}
