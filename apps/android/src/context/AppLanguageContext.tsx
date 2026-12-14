import { getTranslations, type TranslationDictionary } from '@beauty-canvas/shared-constants';
import type { LanguageCode } from '@beauty-canvas/shared-types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

interface AppLanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDictionary;
}

const AppLanguageContext = createContext<AppLanguageContextValue | undefined>(undefined);
const STORAGE_KEY = 'tbc_android_language';

export function AppLanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>('en');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((val) => {
      if (val === 'hi') setLanguageState('hi');
    });
  }, []);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    AsyncStorage.setItem(STORAGE_KEY, lang).catch(() => undefined);
  };

  return (
    <AppLanguageContext.Provider
      value={{ language, setLanguage, t: getTranslations(language) }}
    >
      {children}
    </AppLanguageContext.Provider>
  );
}

export function useAppLanguage(): AppLanguageContextValue {
  const ctx = useContext(AppLanguageContext);
  if (!ctx) throw new Error('useAppLanguage must be used within AppLanguageProvider');
  return ctx;
}
