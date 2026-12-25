import { Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { colors, fonts, createThemedStyles } from '../theme';

/**
 * The Kosowe mark: a chalkboard-green tile with a marigold chalk dot and a
 * serif letterform, echoing the web app's favicon.
 */
export function LogoMark({ size = 46, light = false, style }) {
  useTheme();
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: light ? colors.white : colors.chalkLight,
          borderColor: light ? 'rgba(255,255,255,0.2)' : colors.chalk,
        },
        style,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: size * 0.18,
          right: size * 0.18,
          bottom: size * 0.2,
          height: 1.5,
          borderRadius: 1,
          backgroundColor: light ? 'rgba(34,80,60,0.18)' : 'rgba(255,255,255,0.22)',
        }}
      />
      <Text
        style={[
          styles.letter,
          { fontSize: size * 0.5, color: light ? colors.chalk : colors.white },
        ]}
      >
        K
      </Text>
      <View
        style={{
          position: 'absolute',
          right: size * 0.16,
          top: size * 0.14,
          width: size * 0.16,
          height: size * 0.16,
          borderRadius: size * 0.08,
          backgroundColor: '#e0a84a',
        }}
      />
    </View>
  );
}

export function Logo({ light = false, size = 38, showTagline = true, style }) {
  useTheme();
  return (
    <View style={[styles.logo, style]}>
      <LogoMark size={size} light={light} />
      <View>
        <Text style={[styles.name, { color: light ? colors.white : colors.text }]}>Kosowe</Text>
        {showTagline ? (
          <Text style={[styles.tagline, { color: light ? 'rgba(255,255,255,0.55)' : colors.muted }]}>
            By RainIO Technologies Limited
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = createThemedStyles(() => ({
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  letter: { fontFamily: fonts.display, fontWeight: '700', letterSpacing: -1 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: {
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 22,
    letterSpacing: -0.4,
  },
  tagline: { fontFamily: fonts.bold, fontSize: 7.5, letterSpacing: 1.4, marginTop: 1 },
}));
