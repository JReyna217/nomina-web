import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="kpi-card" [class]="'kpi-' + tone()">
      <div class="kpi-icon"><i [class]="'pi ' + icon()"></i></div>
      <div>
        <div class="kpi-label">{{ label() }}</div>
        <div class="kpi-value">{{ value() }}</div>
        @if (hint()) {
          <div class="kpi-hint">{{ hint() }}</div>
        }
      </div>
    </div>
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly icon = input('pi-wallet');
  readonly hint = input<string>();
  readonly tone = input<'primary' | 'success' | 'danger' | 'info'>('primary');
}
