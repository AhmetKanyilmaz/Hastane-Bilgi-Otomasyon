import { Pipe, PipeTransform } from '@angular/core';
import { formatTrCurrency } from '../utils/format-tr.util';

@Pipe({
  name: 'trCurrency',
  standalone: true,
})
export class TrCurrencyPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatTrCurrency(value);
  }
}
