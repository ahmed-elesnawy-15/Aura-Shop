import { DatePipe } from '@angular/common';
import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../services/language';

@Pipe({
  name: 'localizedDate',
  standalone: true,
  pure: false,
})
export class LocalizedDatePipe implements PipeTransform {
  private readonly datePipe = new DatePipe('en-US');

  constructor(private languageService: LanguageService) {}

  transform(value: Date | string | number | null | undefined): string | null {
    return this.datePipe.transform(
      value,
      'medium',
      undefined,
      this.languageService.locale,
    );
  }
}
