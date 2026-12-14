import {
  BRAND_DARK_PALETTE,
  BRAND_PALETTE,
  type BrandPalette,
  type ThemeMode,
} from '@beauty-canvas/shared-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'tbc_admin_theme';

interface AppThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  palette: BrandPalette;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const AppThemeContext = createContext<AppThemeContextValue | undefined>(undefined);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((val) => {
        if (val === 'dark' || val === 'light') {
          setThemeState(val);
        }
      })
      .catch(() => undefined);
  }, []);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => undefined);
  };

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const palette = theme === 'dark' ? BRAND_DARK_PALETTE : BRAND_PALETTE;

  return (
    <AppThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        palette,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }
  return ctx;
}
