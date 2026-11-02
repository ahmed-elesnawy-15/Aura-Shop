import { Component } from '@angular/core';
import { AppLanguage, LanguageService } from '../services/language';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  template: `
    <div class="language-switcher" role="group" [attr.aria-label]="languageService.translate('Select a language')">
      <button type="button" [class.active]="languageService.language() === 'en'" [attr.aria-pressed]="languageService.language() === 'en'" (click)="setLanguage('en')">EN</button>
      <button type="button" [class.active]="languageService.language() === 'ar'" [attr.aria-pressed]="languageService.language() === 'ar'" (click)="setLanguage('ar')">AR</button>
    </div>
  `,
  styles: [`
    .language-switcher {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px;
      border: 1px solid #e5e7eb;
      border-radius: 9px;
      background: #f9fafb;
      flex-shrink: 0;
    }

    .language-switcher button {
      min-width: 38px;
      padding: 7px 9px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: #4b5563;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .language-switcher button.active {
      background: #eff6ff;
      color: #2563eb;
    }
  `],
})
export class LanguageSwitcher {
  constructor(readonly languageService: LanguageService) {}

  setLanguage(language: AppLanguage): void {
    this.languageService.setLanguage(language);
  }
}
