import { ChangeDetectionStrategy, Component, inject, output, signal, viewChild } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { FileUpload, FileUploadHandlerEvent, FileUploadModule } from 'primeng/fileupload';
import { MessageModule } from 'primeng/message';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { CfdiBatchResult, UploadStatus } from '../../core/models/cfdi.models';
import { CfdiService } from '../../core/services/cfdi.service';
import { extractErrorMessage } from '../../core/services/api-error';

/** Límites alineados con UploadSettings de la API (512 KB por archivo, 50 por lote). */
const MAX_FILE_BYTES = 512 * 1024;
const MAX_FILES = 50;

@Component({
  selector: 'app-cfdi-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, FileUploadModule, MessageModule, TableModule, TagModule],
  template: `
    @if (error()) {
      <p-message severity="error" styleClass="mb-3">{{ error() }}</p-message>
    }

    <p-fileupload
      #uploader
      name="files"
      mode="advanced"
      accept=".xml,text/xml,application/xml"
      [multiple]="true"
      [customUpload]="true"
      [maxFileSize]="maxFileBytes"
      [fileLimit]="maxFiles"
      [disabled]="uploading()"
      chooseLabel="Seleccionar XML"
      uploadLabel="Subir CFDI"
      cancelLabel="Limpiar"
      invalidFileTypeMessageSummary="Tipo de archivo no permitido: "
      invalidFileTypeMessageDetail="solo se aceptan archivos .xml."
      invalidFileSizeMessageSummary="Archivo demasiado grande: "
      invalidFileSizeMessageDetail="el máximo es 512 KB por archivo."
      (uploadHandler)="upload($event)"
    >
      <ng-template #empty>
        <div class="dropzone">
          <i class="pi pi-cloud-upload"></i>
          <p>Arrastra aquí tus archivos <strong>.xml</strong> de nómina (CFDI 3.3 o 4.0)</p>
          <small>Hasta {{ maxFiles }} archivos por carga, máximo 512 KB cada uno</small>
        </div>
      </ng-template>
    </p-fileupload>

    @if (result(); as r) {
      <div class="result-summary">
        <p-tag [value]="r.processed + ' procesados'" severity="success" icon="pi pi-check" />
        <p-tag [value]="r.duplicates + ' duplicados omitidos'" severity="warn" icon="pi pi-clone" />
        <p-tag [value]="r.errors + ' con error'" severity="danger" icon="pi pi-times-circle" />
      </div>

      <p-table [value]="r.files" [tableStyle]="{ 'min-width': '40rem' }" size="small" [scrollable]="true" scrollHeight="280px">
        <ng-template #header>
          <tr>
            <th>Archivo</th>
            <th style="width: 9rem">Resultado</th>
            <th>Detalle</th>
          </tr>
        </ng-template>
        <ng-template #body let-f>
          <tr>
            <td>{{ f.fileName }}</td>
            <td><p-tag [value]="label(f.status)" [severity]="severity(f.status)" /></td>
            <td>
              {{ f.message }}
              @if (f.uuid) {
                <div class="muted uuid">{{ f.uuid }}</div>
              }
            </td>
          </tr>
        </ng-template>
      </p-table>
    }
  `,
})
export class CfdiUploadComponent {
  private readonly cfdi = inject(CfdiService);
  private readonly uploader = viewChild<FileUpload>('uploader');

  /** Emite el resultado del lote (el contenedor puede cerrar el modal o refrescar datos). */
  readonly completed = output<CfdiBatchResult>();

  protected readonly maxFileBytes = MAX_FILE_BYTES;
  protected readonly maxFiles = MAX_FILES;

  readonly uploading = signal(false);
  readonly result = signal<CfdiBatchResult | null>(null);
  readonly error = signal<string | null>(null);

  upload(event: FileUploadHandlerEvent): void {
    if (!event.files.length || this.uploading()) return;
    this.uploading.set(true);
    this.error.set(null);
    this.result.set(null);

    this.cfdi.upload(event.files).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.result.set(res);
        this.uploader()?.clear();
        this.cfdi.notifyUploaded(res);
        this.completed.emit(res);
      },
      error: (err) => {
        this.uploading.set(false);
        this.error.set(extractErrorMessage(err, 'No fue posible subir los archivos.'));
      },
    });
  }

  label(status: UploadStatus): string {
    return { Success: 'Éxito', Duplicate: 'Duplicado', Error: 'Error' }[status];
  }

  severity(status: UploadStatus): 'success' | 'warn' | 'danger' {
    return { Success: 'success', Duplicate: 'warn', Error: 'danger' }[status] as 'success' | 'warn' | 'danger';
  }
}
