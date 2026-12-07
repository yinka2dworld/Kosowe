import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';

export function LogoMark({ size = 46, light = false, style }) {
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: light ? colors.white : colors.brand700,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.letter,
          { fontSize: size * 0.46, color: light ? colors.brand900 : colors.white },
        ]}
      >
        K
      </Text>
      <View
        style={{
          position: 'absolute',
          right: size * 0.15,
          top: size * 0.15,
          width: size * 0.15,
          height: size * 0.15,
          borderRadius: size * 0.075,
          backgroundColor: '#f0b429',
        }}
      />
    </View>
  );
}

export function Logo({ light = false, size = 38, showTagline = true, style }) {
  return (
    <View style={[styles.logo, style]}>
      <LogoMark size={size} light={light} />
      <View>
        <Text style={[styles.name, { color: light ? colors.white : colors.text }]}>Kosowe</Text>
        {showTagline ? (
          <Text style={[styles.tagline, { color: light ? 'rgba(255,255,255,0.5)' : colors.muted }]}>
            SCHOOL MANAGEMENT
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.extrabold, letterSpacing: -1.5 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: -0.6 },
  tagline: { fontFamily: fonts.bold, fontSize: 7.5, letterSpacing: 1.8, marginTop: 1 },
});
