import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LogoMark } from './Brand';
import { colors } from '../theme';

/**
 * Shown while fonts load or the stored session is being restored. Kept
 * font-independent so it renders correctly before Plus Jakarta Sans is ready.
 */
export function BootScreen({ message = 'Preparing your school…' }) {
  return (
    <LinearGradient
      colors={[colors.brand950, colors.brand800, colors.brand900]}
      style={styles.root}
    >
      <View style={styles.markWrap}>
        <LogoMark size={56} light />
      </View>
      <Text style={styles.name}>Kosowe</Text>
      <Text style={styles.tagline}>SCHOOL MANAGEMENT</Text>
      <ActivityIndicator color="rgba(255,255,255,0.72)" style={styles.spinner} />
      <Text style={styles.message}>{message}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  markWrap: { marginBottom: 16 },
  name: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.white,
  },
  tagline: {
    marginTop: 3,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 2.4,
    color: 'rgba(255,255,255,0.45)',
  },
  spinner: { marginTop: 30 },
  message: {
    marginTop: 10,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
  },
});
