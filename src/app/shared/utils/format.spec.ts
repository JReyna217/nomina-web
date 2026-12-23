import { formatCurrency, formatDate } from './format';

describe('format utils', () => {
  it('formatea moneda en MXN', () => {
    const s = formatCurrency(1234.5);
    expect(s).toContain('1,234.50');
    expect(s).toContain('$');
  });

  it('trata null como cero', () => {
    expect(formatCurrency(null)).toContain('0.00');
  });

  it('formatea fechas yyyy-MM-dd sin desfase de zona horaria', () => {
    expect(formatDate('2026-03-15')).toContain('15');
    expect(formatDate('2026-03-01')).toContain('01');
    expect(formatDate(null)).toBe('');
    expect(formatDate('basura')).toBe('');
  });
});
