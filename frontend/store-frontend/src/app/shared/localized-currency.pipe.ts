import { CurrencyPipe } from '@angular/common';
import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../services/language';

@Pipe({
  name: 'localizedCurrency',
  standalone: true,
  pure: false,
})
export class LocalizedCurrencyPipe implements PipeTransform {
  private readonly currencyPipe = new CurrencyPipe('en-US');

  constructor(private languageService: LanguageService) {}

  transform(value: number | null | undefined): string | null {
    return this.currencyPipe.transform(
      value,
      'USD',
      'symbol',
      '1.2-2',
      this.languageService.locale,
    );
  }
}
