import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../services/i18n/translate.pipe';
import { AppLanguage } from '../../services/i18n/translation.models';
import { TranslationService } from '../../services/i18n/translation.service';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './language-selector.component.html',
  styleUrl: './language-selector.component.scss'
})
export class LanguageSelectorComponent {
  private readonly translationService = inject(TranslationService);

  readonly languageOptions = this.translationService.languageOptions;
  readonly currentLanguage = this.translationService.language;

  setLanguage(language: AppLanguage): void {
    this.translationService.setLanguage(language);
  }
}
