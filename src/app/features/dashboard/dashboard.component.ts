import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ChartData, ChartOptions } from 'chart.js';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectModule } from 'primeng/select';
import { CfdiService, DashboardService } from '../../core/services/cfdi.service';
import { extractErrorMessage } from '../../core/services/api-error';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { MONTH_LABELS, formatCurrency } from '../../shared/utils/format';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, ButtonModule, ChartModule, MessageModule, ProgressSpinnerModule, SelectModule, KpiCardComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <h2>Dashboard</h2>
        <div class="filters">
          <div class="form-field inline">
            <label for="year">Año</label>
            <p-select inputId="year" [options]="years()" [ngModel]="year()" (ngModelChange)="selectedYear.set($event)" styleClass="w-full" appendTo="body" />
          </div>
          <div class="form-field inline">
            <label for="rfc">Empresa emisora</label>
            <p-select inputId="rfc" [options]="emisorOptions()" optionLabel="label" optionValue="rfc"
                      [ngModel]="rfc()" (ngModelChange)="rfc.set($event)" styleClass="w-full" appendTo="body" />
          </div>
        </div>
      </div>

      @if (filters.error() || summary.error()) {
        <p-message severity="error" styleClass="mb-3">{{ errorMessage() }}</p-message>
      }

      @if (filters.isLoading() && !filters.hasValue()) {
        <div class="center"><p-progress-spinner ariaLabel="Cargando" /></div>
      } @else if (filters.hasValue() && filters.value().years.length === 0) {
        <div class="empty-state">
          <i class="pi pi-inbox"></i>
          <h3>Aún no tienes CFDI de nómina</h3>
          <p>Sube tus archivos XML para ver tus ingresos, percepciones y deducciones.</p>
          <p-button label="Agregar CFDI" icon="pi pi-plus" routerLink="/cfdi/upload" />
        </div>
      } @else if (summary.value(); as s) {
        <div class="kpi-grid" [class.loading]="summary.isLoading()">
          <app-kpi-card label="Ingreso neto total" [value]="money(s.ingresoNetoTotal)" icon="pi-wallet" tone="primary"
                        [hint]="s.cfdiCount + ' CFDI en ' + s.year" />
          <app-kpi-card label="Sueldo promedio mensual" [value]="money(s.sueldoPromedioMensual)" icon="pi-chart-line" tone="info"
                        hint="Sobre meses con CFDI" />
          <app-kpi-card label="Total percepciones" [value]="money(s.totalPercepciones)" icon="pi-arrow-circle-up" tone="success" />
          <app-kpi-card label="Total deducciones" [value]="money(s.totalDeducciones)" icon="pi-arrow-circle-down" tone="danger" />
        </div>

        <div class="chart-card" [class.loading]="summary.isLoading()">
          <h3>Percepciones vs. deducciones por mes — {{ s.year }}</h3>
          <div class="chart-wrap">
            <p-chart type="bar" [data]="chartData()" [options]="chartOptions" height="380px" ariaLabel="Gráfico mensual de percepciones, deducciones e ingreso neto" />
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardComponent {
  private readonly dashboard = inject(DashboardService);
  private readonly cfdi = inject(CfdiService);

  readonly selectedYear = signal<number | null>(null);
  readonly rfc = signal<string | null>(null);

  readonly filters = rxResource({ stream: () => this.dashboard.getFilters() });

  readonly years = computed(() => {
    if (!this.filters.hasValue()) return [new Date().getFullYear()];
    const f = this.filters.value();
    const selectedRfc = this.rfc();
    const ys = selectedRfc
      ? (f.emisores.find((e) => e.rfc === selectedRfc)?.years ?? [])
      : f.years;
    return ys.length ? ys : [new Date().getFullYear()];
  });

  /** Año seleccionado si existe en los años activos del filtro actual; si no, el más reciente. */
  readonly year = computed(() => {
    const available = this.years();
    const picked = this.selectedYear();
    return picked !== null && available.includes(picked) ? picked : available[0];
  });

  readonly emisorOptions = computed(() => [
    { rfc: null as string | null, label: 'Todas las empresas' },
    ...(this.filters.hasValue() ? this.filters.value().emisores : []).map((e) => ({
      rfc: e.rfc as string | null,
      label: `${e.nombre} (${e.rfc})`,
    })),
  ]);

  readonly summary = rxResource({
    params: () => (this.filters.hasValue() ? { year: this.year(), rfc: this.rfc() } : undefined),
    stream: ({ params }) => this.dashboard.getSummary(params.year, params.rfc),
  });

  readonly errorMessage = computed(() =>
    extractErrorMessage(this.filters.error() ?? this.summary.error(), 'No fue posible cargar el dashboard.'),
  );

  readonly chartData = computed<ChartData>(() => {
    const monthly = this.summary.hasValue() ? this.summary.value().monthly : [];
    const byMonth = (pick: (m: (typeof monthly)[number]) => number) =>
      MONTH_LABELS.map((_, i) => pick(monthly.find((m) => m.month === i + 1) ?? ({} as (typeof monthly)[number])) || 0);

    return {
      labels: MONTH_LABELS,
      datasets: [
        { type: 'bar', label: 'Percepciones', data: byMonth((m) => m.percepciones), backgroundColor: '#22c55e' },
        { type: 'bar', label: 'Deducciones', data: byMonth((m) => m.deducciones), backgroundColor: '#ef4444' },
        {
          type: 'line',
          label: 'Ingreso neto',
          data: byMonth((m) => m.ingresoNeto),
          borderColor: '#3b82f6',
          backgroundColor: '#3b82f6',
          tension: 0.3,
          borderWidth: 3,
        },
      ],
    } as ChartData;
  });

  readonly chartOptions: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}` },
      },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (v) => formatCurrency(Number(v)) } },
    },
  };

  constructor() {
    // Tras cargar CFDI desde el modal se refrescan filtros y resumen.
    this.cfdi.uploaded$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.filters.reload();
      this.summary.reload();
    });
  }

  protected money(value: number): string {
    return formatCurrency(value);
  }
}
