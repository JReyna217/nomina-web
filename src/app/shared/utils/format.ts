const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const dateFmt = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });

export const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function formatCurrency(value: number | null | undefined): string {
  return currency.format(value ?? 0);
}

/** Acepta Date o cadenas ISO (yyyy-MM-dd se interpreta como fecha local, sin desfase de zona). */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date =
    typeof value === 'string'
      ? /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value)
      : value;
  return Number.isNaN(date.getTime()) ? '' : dateFmt.format(date);
}
