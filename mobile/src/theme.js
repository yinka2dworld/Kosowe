export const colors = {
  brand50: '#f7f5fa',
  brand100: '#eeeaf4',
  brand200: '#ddd6e9',
  brand300: '#c5bad9',
  brand400: '#a99ac5',
  brand500: '#8977aa',
  brand600: '#705d91',
  brand700: '#594876',
  brand800: '#46395f',
  brand900: '#352c49',
  brand950: '#282235',
  bg: '#faf9fc',
  card: '#ffffff',
  border: '#eeecf1',
  borderStrong: '#dedbe4',
  text: '#282532',
  muted: '#706d78',
  subtle: '#96929e',
  danger: '#e11d48',
  dangerSoft: '#fff1f4',
  success: '#705d91',
  successSoft: '#f7f5fa',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  info: '#2563eb',
  infoSoft: '#eff6ff',
  amber: '#b45309',
  white: '#ffffff',
  overlay: 'rgba(40, 34, 53, 0.48)',
};

export const fonts = {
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
  shadowColor: '#282235',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.06,
  shadowRadius: 18,
  elevation: 3,
};

export const softShadow = {
  shadowColor: '#282235',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.04,
  shadowRadius: 8,
  elevation: 1,
};

export const tones = {
  brand: { bg: colors.brand50, fg: colors.brand700, border: colors.brand200 },
  success: { bg: colors.successSoft, fg: '#594876', border: '#ddd6e9' },
  warning: { bg: colors.warningSoft, fg: colors.amber, border: '#fde8b5' },
  danger: { bg: colors.dangerSoft, fg: '#be123c', border: '#fbd0da' },
  info: { bg: colors.infoSoft, fg: '#1d4ed8', border: '#d4e3fb' },
  neutral: { bg: '#f7f6f9', fg: '#504d59', border: '#eeecf1' },
};

export function tone(name) {
  return tones[name] || tones.neutral;
}
