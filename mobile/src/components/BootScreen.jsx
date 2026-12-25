import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LogoMark } from './Brand';
import { useTheme } from '../context/ThemeContext';
import { colors, createThemedStyles } from '../theme';

/**
 * Shown while fonts load or the stored session is being restored. Kept
 * font-independent so it renders correctly before Plus Jakarta Sans is ready.
 */
export function BootScreen({ message = 'Preparing your school…' }) {
  useTheme();
  return (
    <LinearGradient
      colors={[colors.chalk, colors.chalkMid, colors.chalkLight]}
      style={styles.root}
    >
      <View style={styles.brandRow}>
        <View style={styles.markWrap}>
          <LogoMark size={58} light />
        </View>
        <View>
          <Text style={styles.name}>Kosowe</Text>
          <Text style={styles.tagline}>By RainIO Technologies Limited</Text>
        </View>
      </View>
      <View style={styles.rule} />
      <ActivityIndicator color="#e0a84a" style={styles.spinner} />
      <Text style={styles.message}>{message}</Text>
    </LinearGradient>
  );
}

const styles = createThemedStyles(() => ({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  markWrap: {
    padding: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  name: {
    fontSize: 32,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
    color: colors.white,
    letterSpacing: -0.6,
  },
  tagline: {
    marginTop: 3,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: 'rgba(216,239,226,0.6)',
  },
  rule: {
    width: 46,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#e0a84a',
    marginTop: 26,
    opacity: 0.9,
  },
  spinner: { marginTop: 24 },
  message: {
    marginTop: 12,
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.62)',
  },
}));
