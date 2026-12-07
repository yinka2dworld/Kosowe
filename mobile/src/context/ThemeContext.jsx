import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getItem, setItem } from '../lib/storage';
import { colors as lightColors } from '../theme';

const STORAGE_KEY = 'kosowe.theme';
const ThemeContext = createContext(null);

const darkOverrides = {
  brand50: '#302b38',
  brand100: '#3b3447',
  brand200: '#514762',
  brand300: '#695b7d',
  brand400: '#8877a0',
  brand500: '#a99ac5',
  brand600: '#c5bad9',
  brand700: '#594876',
  brand800: '#46395f',
  brand900: '#352c49',
  brand950: '#282235',
  bg: '#15141a',
  card: '#1b1a21',
  border: '#292731',
  borderStrong: '#3a3743',
  text: '#e8e6ec',
  muted: '#a29eaa',
  subtle: '#85818d',
  success: '#a99ac5',
  successSoft: '#302b38',
  white: '#f8f7fa',
  overlay: 'rgba(0, 0, 0, 0.62)',
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    getItem(STORAGE_KEY).then((stored) => {
      if (!active) return;
      setTheme(stored === 'dark' ? 'dark' : 'light');
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ready) setItem(STORAGE_KEY, theme);
  }, [ready, theme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      colors: theme === 'dark' ? { ...lightColors, ...darkOverrides } : lightColors,
      toggleTheme: () => setTheme((current) => current === 'dark' ? 'light' : 'dark'),
    }),
    [theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
