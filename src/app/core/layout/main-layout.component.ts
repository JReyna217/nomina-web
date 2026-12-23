import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { AuthService } from '../services/auth.service';
import { CfdiUploadComponent } from '../../features/cfdi-upload/cfdi-upload.component';

/** Shell autenticado: menú superior + contenido + modal "Agregar CFDI". */
@Component({
  selector: 'app-main-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, DialogModule, CfdiUploadComponent],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/dashboard"><i class="pi pi-wallet"></i> Nómina CFDI</a>

      <nav>
        <a routerLink="/dashboard" routerLinkActive="active"><i class="pi pi-chart-bar"></i> Dashboard</a>
        <a routerLink="/security" routerLinkActive="active"><i class="pi pi-shield"></i> Seguridad / MFA</a>
      </nav>

      <div class="topbar-actions">
        <p-button label="Agregar CFDI" icon="pi pi-plus" (onClick)="uploadVisible.set(true)" />
        <span class="user-name" [title]="auth.user()?.email ?? ''">{{ auth.user()?.fullName }}</span>
        <p-button label="Cerrar sesión" icon="pi pi-sign-out" severity="secondary" [text]="true" (onClick)="auth.logout()" />
      </div>
    </header>

    <main>
      <router-outlet />
    </main>

    <p-dialog header="Agregar CFDI" [modal]="true" [draggable]="false" [style]="{ width: 'min(900px, 95vw)' }"
              [visible]="uploadVisible()" (visibleChange)="uploadVisible.set($event)">
      @if (uploadVisible()) {
        <app-cfdi-upload />
      }
    </p-dialog>
  `,
})
export class MainLayoutComponent {
  protected readonly auth = inject(AuthService);
  readonly uploadVisible = signal(false);
}
