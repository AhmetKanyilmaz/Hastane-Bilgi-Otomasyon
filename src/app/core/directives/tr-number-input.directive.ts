import { Directive, ElementRef, HostListener, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatLiveTrInput, formatTrNumber, parseTrNumber } from '../utils/format-tr.util';

/**
 * Turkish number formatting input directive (`tr-TR`):
 * - Live typing: 25000 -> "25.000", 25000,50 -> "25.000,50" without misinterpreting thousands dots as decimals.
 * - Paste: handles "25.000,50", "₺25.000,50", "25000.50", "25000,50".
 * - Preserves numeric `number | null` value on the Angular FormControl / ngModel.
 */
@Directive({
  selector: 'input[appTrNumberInput]',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TrNumberInputDirective),
      multi: true,
    },
  ],
})
export class TrNumberInputDirective implements ControlValueAccessor {
  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private readonly el: ElementRef<HTMLInputElement>) {}

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const { display, numericValue } = formatLiveTrInput(input.value);
    if (input.value !== display) {
      input.value = display;
    }
    this.onChange(numericValue);
  }

  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text') ?? '';
    if (!pasted) return;
    event.preventDefault();
    const parsed = parseTrNumber(pasted, 'paste');
    if (parsed === null) {
      this.el.nativeElement.value = '';
      this.onChange(null);
      return;
    }
    this.el.nativeElement.value = formatTrNumber(parsed);
    this.onChange(parsed);
  }

  @HostListener('blur')
  onBlur(): void {
    const parsed = parseTrNumber(this.el.nativeElement.value, 'typing');
    this.el.nativeElement.value = parsed !== null ? formatTrNumber(parsed) : '';
    this.onTouched();
  }

  writeValue(value: number | string | null | undefined): void {
    if (value === null || value === undefined || value === '') {
      this.el.nativeElement.value = '';
      return;
    }
    const num = typeof value === 'number' ? value : parseTrNumber(String(value), 'paste');
    this.el.nativeElement.value = num !== null ? formatTrNumber(num) : '';
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.el.nativeElement.disabled = isDisabled;
  }
}
