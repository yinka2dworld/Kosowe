import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import { getItem, setItem } from '../lib/storage';
import {
  darkColors,
  lightColors,
  setActivePalette,
  tonesFor,
} from '../theme';

const STORAGE_KEY = 'kosowe.theme';
const ThemeContext = createContext(null);

function initialTheme() {
  try {
    return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    getItem(STORAGE_KEY).then((stored) => {
      if (!active) return;
      if (stored === 'dark' || stored === 'light') setTheme(stored);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ready) setItem(STORAGE_KEY, theme);
  }, [ready, theme]);

  // Keep the live palette proxy in sync before children render this pass.
  setActivePalette(theme === 'dark');

  const value = useMemo(() => {
    const palette = theme === 'dark' ? darkColors : lightColors;
    setActivePalette(theme === 'dark');
    return {
      theme,
      isDark: theme === 'dark',
      colors: palette,
      tones: tonesFor(palette),
      setTheme,
      toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
    };
  }, [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
