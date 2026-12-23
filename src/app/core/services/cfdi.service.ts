import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CfdiBatchResult, DashboardFilters, DashboardSummary } from '../models/cfdi.models';

@Injectable({ providedIn: 'root' })
export class CfdiService {
  private readonly http = inject(HttpClient);
  private readonly uploadedSubject = new Subject<CfdiBatchResult>();

  /** Emite tras cada carga para que el dashboard se refresque. */
  readonly uploaded$ = this.uploadedSubject.asObservable();

  upload(files: File[]): Observable<CfdiBatchResult> {
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    return this.http.post<CfdiBatchResult>(`${environment.apiUrl}/cfdi/upload`, form);
  }

  notifyUploaded(result: CfdiBatchResult): void {
    if (result.processed > 0) this.uploadedSubject.next(result);
  }
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/dashboard`;

  getFilters(): Observable<DashboardFilters> {
    return this.http.get<DashboardFilters>(`${this.base}/filters`);
  }

  getSummary(year?: number | null, rfc?: string | null): Observable<DashboardSummary> {
    let params = new HttpParams();
    if (year) params = params.set('year', year);
    if (rfc) params = params.set('rfc', rfc);
    return this.http.get<DashboardSummary>(`${this.base}/summary`, { params });
  }
}
