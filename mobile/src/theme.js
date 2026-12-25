import { Platform, StyleSheet } from 'react-native';

/**
 * Kosowe's school-inspired palette: chalkboard green, warm exercise-book cream
 * and a marigold accent. `lightColors` and `darkColors` share the same keys so
 * every screen can consume a single semantic palette.
 */
export const lightColors = {
  brand50: '#eff7f1',
  brand100: '#d9ecdf',
  brand200: '#b5d8c2',
  brand300: '#88bd9f',
  brand400: '#5c9d7d',
  brand500: '#3f8062',
  brand600: '#2f664d',
  brand700: '#22503c',
  brand800: '#1b4031',
  brand900: '#163429',
  brand950: '#0d211a',
  bg: '#f7f3e8',
  card: '#fffdf7',
  border: '#e5dece',
  borderStrong: '#cfc6b2',
  text: '#1c261f',
  muted: '#5d665e',
  subtle: '#8b9187',
  danger: '#d04855',
  dangerSoft: '#fceef0',
  dangerBorder: '#f3c6cc',
  dangerText: '#be123c',
  success: '#2f664d',
  successSoft: '#e8f3ec',
  successBorder: '#b9dbc7',
  successText: '#22503c',
  warning: '#b45309',
  warningSoft: '#fdf4e3',
  warningBorder: '#f1d7a2',
  warningText: '#92400e',
  info: '#2563eb',
  infoSoft: '#eaf1fc',
  infoBorder: '#c6dbf8',
  infoText: '#1d4ed8',
  amber: '#b45309',
  white: '#ffffff',
  chalk: '#0d211a',
  chalkMid: '#163429',
  chalkLight: '#22503c',
  primary: '#22503c',
  neutralBg: '#f1eee5',
  neutralFg: '#585345',
  neutralBorder: '#e5dece',
  overlay: 'rgba(13, 33, 26, 0.55)',
};

export const darkColors = {
  brand50: '#12241d',
  brand100: '#1a3328',
  brand200: '#284a3c',
  brand300: '#3a6453',
  brand400: '#4f816b',
  brand500: '#66a88a',
  brand600: '#8ac3a7',
  brand700: '#b2ddc7',
  brand800: '#cfeede',
  brand900: '#e5f6ed',
  brand950: '#f4fbf7',
  bg: '#11130f',
  card: '#1b1d17',
  border: '#2e3128',
  borderStrong: '#43483a',
  text: '#eef0e6',
  muted: '#b1b6a7',
  subtle: '#8f9585',
  danger: '#e05a67',
  dangerSoft: '#331a1e',
  dangerBorder: '#602e35',
  dangerText: '#f6a6b0',
  success: '#6fbf99',
  successSoft: '#13291f',
  successBorder: '#2a5542',
  successText: '#a4e0c2',
  warning: '#d99a2b',
  warningSoft: '#2d2313',
  warningBorder: '#59441d',
  warningText: '#f1cc7d',
  info: '#5ea0f0',
  infoSoft: '#152431',
  infoBorder: '#2a4860',
  infoText: '#9ec8f5',
  amber: '#e0a84a',
  white: '#ffffff',
  chalk: '#0d211a',
  chalkMid: '#163429',
  chalkLight: '#22503c',
  primary: '#2f664d',
  neutralBg: '#22251d',
  neutralFg: '#b1b6a7',
  neutralBorder: '#34382e',
  overlay: 'rgba(0, 0, 0, 0.68)',
};

let activePalette = lightColors;

export function setActivePalette(isDark) {
  activePalette = isDark ? darkColors : lightColors;
}

export function getActivePalette() {
  return activePalette;
}

/**
 * A live palette proxy. Reading `colors.brand700` always returns the value for
 * the currently active theme, so render-time colour lookups follow theme
 * changes without importing ThemeContext everywhere.
 */
export const colors = new Proxy(
  {},
  {
    get(_target, property) {
      return activePalette[property];
    },
    has(_target, property) {
      return property in activePalette;
    },
    ownKeys() {
      return Reflect.ownKeys(activePalette);
    },
    getOwnPropertyDescriptor(_target, property) {
      if (!(property in activePalette)) return undefined;
      return {
        configurable: true,
        enumerable: true,
        value: activePalette[property],
      };
    },
  }
);

/**
 * Drop-in replacement for StyleSheet.create that rebuilds the sheet whenever
 * the active colour palette changes. Existing static `colors.*` references in
 * the factory are evaluated against the live palette during each rebuild.
 */
export function createThemedStyles(factory) {
  let cachedPalette;
  let cachedSheet;

  return new Proxy(
    {},
    {
      get(_target, key) {
        if (typeof key !== 'string') return undefined;
        if (cachedPalette !== activePalette) {
          cachedSheet = StyleSheet.create(factory(activePalette));
          cachedPalette = activePalette;
        }
        return cachedSheet[key];
      },
    }
  );
}

export const fonts = {
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  shadowColor: '#0d211a',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 18,
  elevation: 3,
};

export const softShadow = {
  shadowColor: '#0d211a',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.05,
  shadowRadius: 8,
  elevation: 1,
};

export function tonesFor(palette = activePalette) {
  return {
    brand: { bg: palette.brand50, fg: palette.brand700, border: palette.brand200 },
    success: {
      bg: palette.successSoft,
      fg: palette.successText,
      border: palette.successBorder,
    },
    warning: {
      bg: palette.warningSoft,
      fg: palette.warningText,
      border: palette.warningBorder,
    },
    danger: {
      bg: palette.dangerSoft,
      fg: palette.dangerText,
      border: palette.dangerBorder,
    },
    info: {
      bg: palette.infoSoft,
      fg: palette.infoText,
      border: palette.infoBorder,
    },
    neutral: {
      bg: palette.neutralBg,
      fg: palette.neutralFg,
      border: palette.neutralBorder,
    },
  };
}

export const tones = tonesFor(lightColors);

export function tone(name) {
  const palette = tonesFor(activePalette);
  return palette[name] || palette.neutral;
}
