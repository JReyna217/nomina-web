import { Pipe, PipeTransform } from '@angular/core';
import { formatCurrency, formatDate } from './format';

@Pipe({ name: 'mxn' })
export class MxnPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatCurrency(value);
  }
}

@Pipe({ name: 'fechaMx' })
export class FechaMxPipe implements PipeTransform {
  transform(value: Date | string | null | undefined): string {
    return formatDate(value);
  }
}
