import type { LanguageCode } from '@beauty-canvas/shared-types';
import { en, type TranslationDictionary } from './en';
import { hi } from './hi';

export { en, hi };
export type { TranslationDictionary };

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en,
  hi,
};

export function getTranslations(language: LanguageCode): TranslationDictionary {
  return TRANSLATIONS[language] ?? en;
}
