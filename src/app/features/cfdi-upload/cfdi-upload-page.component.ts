import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CfdiUploadComponent } from './cfdi-upload.component';

/** Ruta /cfdi/upload (protegida): la misma vista del modal, a página completa. */
@Component({
  selector: 'app-cfdi-upload-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CfdiUploadComponent],
  template: `
    <div class="page">
      <h2>Agregar CFDI</h2>
      <app-cfdi-upload />
    </div>
  `,
})
export class CfdiUploadPageComponent {}
