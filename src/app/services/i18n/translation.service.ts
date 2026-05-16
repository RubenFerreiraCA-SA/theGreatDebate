import { DOCUMENT } from '@angular/common';
import { computed, effect, Inject, Injectable, signal } from '@angular/core';
import { AppLanguage, LanguageOption } from './translation.models';
import { translations } from './translations';

@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly storageKey = 'great_debate_language';
  private readonly fallbackLanguage: AppLanguage = 'en';
  private readonly currentLanguageSignal = signal<AppLanguage>(this.getInitialLanguage());

  readonly language = this.currentLanguageSignal.asReadonly();
  readonly languageOptions: LanguageOption[] = [
    { code: 'en', label: 'language.en', nativeLabel: 'English' },
    { code: 'af', label: 'language.af', nativeLabel: 'Afrikaans' },
    { code: 'zu', label: 'language.zu', nativeLabel: 'isiZulu' },
    { code: 'xh', label: 'language.xh', nativeLabel: 'isiXhosa' },
    { code: 'nso', label: 'language.nso', nativeLabel: 'Sepedi' },
    { code: 'tn', label: 'language.tn', nativeLabel: 'Setswana' },
    { code: 'st', label: 'language.st', nativeLabel: 'Sesotho' },
    { code: 'ts', label: 'language.ts', nativeLabel: 'itsonga' },
    { code: 'ss', label: 'language.ss', nativeLabel: 'siSwati' },
    { code: 've', label: 'language.ve', nativeLabel: 'Tshivenda' },
    { code: 'nr', label: 'language.nr', nativeLabel: 'isiNdebele' }
  ];

  readonly documentLanguage = computed(() => this.currentLanguageSignal());

  constructor(@Inject(DOCUMENT) private readonly document: Document) {
    effect(() => {
      const language = this.currentLanguageSignal();
      localStorage.setItem(this.storageKey, language);
      this.document.documentElement.lang = language;
    });
  }

  setLanguage(language: AppLanguage): void {
    if (!translations[language]) {
      this.currentLanguageSignal.set(this.fallbackLanguage);
      return;
    }

    this.currentLanguageSignal.set(language);
  }

  translate(key: string, params?: Record<string, string | number>): string {
    const language = this.currentLanguageSignal();
    const template = translations[language][key]
      ?? translations[this.fallbackLanguage][key]
      ?? key;

    if (!params) {
      return template;
    }

    return Object.entries(params).reduce(
      (value, [paramKey, paramValue]) => value.replaceAll(`{{ ${paramKey} }}`, String(paramValue)),
      template
    );
  }

  getCurrentLanguageName(): string {
    const language = this.currentLanguageSignal();
    return this.languageOptions.find((option) => option.code === language)?.nativeLabel ?? 'English';
  }

  private getInitialLanguage(): AppLanguage {
    const savedLanguage = localStorage.getItem(this.storageKey) as AppLanguage | null;

    if (savedLanguage && translations[savedLanguage]) {
      return savedLanguage;
    }

    const browserLanguage = navigator.language.toLowerCase();

    if (browserLanguage.startsWith('af')) return 'af';
    if (browserLanguage.startsWith('zu')) return 'zu';
    if (browserLanguage.startsWith('xh')) return 'xh';
    if (browserLanguage.startsWith('nso')) return 'nso';
    if (browserLanguage.startsWith('tn')) return 'tn';
    if (browserLanguage.startsWith('st')) return 'st';
    if (browserLanguage.startsWith('ts')) return 'ts';
    if (browserLanguage.startsWith('ss')) return 'ss';
    if (browserLanguage.startsWith('ve')) return 've';
    if (browserLanguage.startsWith('nr')) return 'nr';

    return this.fallbackLanguage;
  }
}
