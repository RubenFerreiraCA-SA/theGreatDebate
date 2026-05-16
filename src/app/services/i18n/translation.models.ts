export type AppLanguage =
  | 'en'
  | 'af'
  | 'zu'
  | 'xh'
  | 'nso'
  | 'tn'
  | 'st'
  | 'ts'
  | 'ss'
  | 've'
  | 'nr';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
}

export type TranslationDictionary = Record<string, string>;
