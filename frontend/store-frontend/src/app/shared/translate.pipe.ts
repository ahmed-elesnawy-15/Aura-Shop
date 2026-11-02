import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../services/language';

@Pipe({
  name: 'translate',
  standalone: true,
  pure: false,
})
export class TranslatePipe implements PipeTransform {
  constructor(private languageService: LanguageService) {}

  transform(
    value: string,
    params?: Record<string, string | number>,
  ): string {
    return this.languageService.translate(value, params);
  }
}
