import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputOtpModule } from 'primeng/inputotp';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { TagModule } from 'primeng/tag';
import { toDataURL } from 'qrcode';
import { AuthService } from '../../core/services/auth.service';
import { extractErrorMessage } from '../../core/services/api-error';

type Phase = 'idle' | 'setup' | 'codes';

@Component({
  selector: 'app-security-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ButtonModule, CardModule, InputOtpModule, MessageModule, PasswordModule, TagModule],
  template: `
    <div class="page narrow">
      <h2>Seguridad / MFA</h2>

      <p-card>
        <ng-template #header>
          <div class="card-title-row">
            <span><i class="pi pi-shield"></i> Autenticación en dos pasos (TOTP)</span>
            @if (auth.user()?.mfaEnabled) {
              <p-tag value="Activada" severity="success" />
            } @else {
              <p-tag value="Desactivada" severity="warn" />
            }
          </div>
        </ng-template>

        @if (error()) {
          <p-message severity="error" styleClass="mb-3">{{ error() }}</p-message>
        }
        @if (info()) {
          <p-message severity="success" styleClass="mb-3">{{ info() }}</p-message>
        }

        @switch (phase()) {
          @case ('setup') {
            <ol class="steps">
              <li>Abre Google Authenticator, Microsoft Authenticator o Authy y escanea el código QR.</li>
              <li>Si no puedes escanearlo, captura esta clave manualmente.</li>
              <li>Escribe el código de 6 dígitos que muestra la app para confirmar.</li>
            </ol>
            <div class="qr-row">
              @if (qrDataUrl()) {
                <img [src]="qrDataUrl()" alt="Código QR para configurar MFA" width="220" height="220" />
              }
              <div>
                <div class="muted">Clave manual</div>
                <code class="secret">{{ secret() }}</code>
                <p-button label="Copiar clave" icon="pi pi-copy" severity="secondary" size="small" [text]="true" (onClick)="copy(secret())" />
              </div>
            </div>
            <div class="form-field center">
              <p-inputotp [length]="6" [integerOnly]="true" [ngModel]="code()" (ngModelChange)="code.set($event)" />
            </div>
            <div class="actions">
              <p-button label="Confirmar y activar" icon="pi pi-check" [loading]="loading()" [disabled]="!isCodeValid()" (onClick)="confirm()" />
              <p-button label="Cancelar" severity="secondary" [outlined]="true" (onClick)="cancel()" />
            </div>
          }
          @case ('codes') {
            <p-message severity="warn" styleClass="mb-3">
              Guarda estos códigos de recuperación en un lugar seguro. Cada uno sirve una sola vez y
              <strong>no volverán a mostrarse</strong>.
            </p-message>
            <div class="recovery-grid">
              @for (c of recoveryCodes(); track c) {
                <code>{{ c }}</code>
              }
            </div>
            <div class="actions">
              <p-button label="Copiar" icon="pi pi-copy" severity="secondary" (onClick)="copy(recoveryCodes().join('\\n'))" />
              <p-button label="Descargar .txt" icon="pi pi-download" severity="secondary" (onClick)="download()" />
              <p-button label="Ya los guardé" icon="pi pi-check" (onClick)="finish()" />
            </div>
          }
          @default {
            @if (!auth.user()?.mfaEnabled) {
              <p>Protege tu cuenta con un segundo factor. Al iniciar sesión se te pedirá un código de tu app autenticadora.</p>
              <p-button label="Activar MFA" icon="pi pi-lock" [loading]="loading()" (onClick)="startSetup()" />
            } @else {
              <p>MFA está activo. Para desactivarlo confirma tu contraseña y un código vigente de tu app.</p>
              <div class="form-field">
                <label for="pwd">Contraseña actual</label>
                <p-password inputId="pwd" [ngModel]="password()" (ngModelChange)="password.set($event)" [feedback]="false" [toggleMask]="true" autocomplete="current-password" fluid />
              </div>
              <div class="form-field center">
                <p-inputotp [length]="6" [integerOnly]="true" [ngModel]="code()" (ngModelChange)="code.set($event)" />
              </div>
              <p-button label="Desactivar MFA" icon="pi pi-unlock" severity="danger" [loading]="loading()"
                        [disabled]="!password() || !isCodeValid()" (onClick)="disable()" />
            }
          }
        }
      </p-card>
    </div>
  `,
})
export class SecuritySettingsComponent {
  protected readonly auth = inject(AuthService);

  readonly phase = signal<Phase>('idle');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly secret = signal('');
  readonly qrDataUrl = signal('');
  readonly code = signal('');
  readonly password = signal('');
  readonly recoveryCodes = signal<string[]>([]);

  isCodeValid(): boolean {
    return /^\d{6}$/.test(this.code() ?? '');
  }

  startSetup(): void {
    this.begin();
    this.auth.setupMfa().subscribe({
      next: async (res) => {
        this.secret.set(res.secret);
        this.qrDataUrl.set(await toDataURL(res.otpAuthUri, { width: 220, margin: 1 }));
        this.code.set('');
        this.phase.set('setup');
        this.loading.set(false);
      },
      error: (err) => this.fail(err, 'No fue posible iniciar la configuración de MFA.'),
    });
  }

  confirm(): void {
    if (!this.isCodeValid()) return;
    this.begin();
    this.auth.confirmMfa(this.code()).subscribe({
      next: (res) => {
        this.recoveryCodes.set(res.recoveryCodes);
        this.secret.set('');
        this.qrDataUrl.set('');
        this.code.set('');
        this.phase.set('codes');
        this.loading.set(false);
      },
      error: (err) => {
        this.code.set('');
        this.fail(err, 'Código inválido.');
      },
    });
  }

  disable(): void {
    this.begin();
    this.auth.disableMfa({ password: this.password(), code: this.code() }).subscribe({
      next: () => {
        this.password.set('');
        this.code.set('');
        this.loading.set(false);
        this.info.set('MFA desactivada.');
      },
      error: (err) => {
        this.code.set('');
        this.fail(err, 'No fue posible desactivar MFA.');
      },
    });
  }

  cancel(): void {
    this.phase.set('idle');
    this.secret.set('');
    this.qrDataUrl.set('');
    this.code.set('');
    this.error.set(null);
  }

  finish(): void {
    this.recoveryCodes.set([]);
    this.phase.set('idle');
    this.info.set('MFA activada correctamente.');
  }

  copy(text: string): void {
    void navigator.clipboard?.writeText(text);
  }

  download(): void {
    const blob = new Blob([this.recoveryCodes().join('\n') + '\n'], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nomina-codigos-recuperacion.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  private begin(): void {
    this.loading.set(true);
    this.error.set(null);
    this.info.set(null);
  }

  private fail(err: unknown, fallback: string): void {
    this.loading.set(false);
    this.error.set(extractErrorMessage(err, fallback));
  }
}
