export type UploadStatus = 'Success' | 'Duplicate' | 'Error';

export interface CfdiFileResult {
  fileName: string;
  status: UploadStatus;
  uuid: string | null;
  message: string | null;
}

export interface CfdiBatchResult {
  total: number;
  processed: number;
  duplicates: number;
  errors: number;
  files: CfdiFileResult[];
}

export interface EmisorOption {
  rfc: string;
  nombre: string;
  years: number[];
}

export interface DashboardFilters {
  years: number[];
  emisores: EmisorOption[];
}

export interface MonthlyTotals {
  month: number;
  percepciones: number;
  deducciones: number;
  otrosPagos: number;
  ingresoNeto: number;
  cfdis: number;
}

export interface DashboardSummary {
  year: number;
  rfc: string | null;
  cfdiCount: number;
  ingresoNetoTotal: number;
  sueldoPromedioMensual: number;
  totalPercepciones: number;
  totalDeducciones: number;
  totalOtrosPagos: number;
  monthly: MonthlyTotals[];
}
