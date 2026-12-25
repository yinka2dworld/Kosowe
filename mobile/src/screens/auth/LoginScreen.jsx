import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { Button, InfoBanner, Input } from '../../components/UI';
import { GoogleAuthButton } from '../../components/GoogleAuthButton';
import { Logo } from '../../components/Brand';
import { colors, fonts, radius, shadow, createThemedStyles } from '../../theme';
import { useTheme } from '../../context/ThemeContext';

export default function LoginScreen() {
  const { colors: themeColors } = useTheme();
  const { login, google, trialSessions, trialTerms } = useAuth();
  const navigation = useNavigation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!form.email.trim() || !form.password) {
      setError('Enter your email address and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
    } catch (requestError) {
      setError(requestError?.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <LinearGradient
      colors={[themeColors.chalk, themeColors.chalkMid, themeColors.chalkLight]}
      style={styles.root}
    >
      <StatusBar style="light" />
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.root}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.hero}>
              <Logo light size={44} />
              <Text style={styles.heroTitle}>The operating system for modern Nigerian schools.</Text>
              <Text style={styles.heroText}>
                Attendance, results, fees and communication — for your whole school, in one calm
                place.
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              <Text style={[styles.cardEyebrow, { color: themeColors.brand600 }]}>Welcome back</Text>
              <Text style={[styles.cardTitle, { color: themeColors.text }]}>Sign in to your school</Text>

              {error ? (
                <InfoBanner
                  toneName="danger"
                  icon="alert-circle"
                  style={{ marginTop: 14, marginBottom: 4 }}
                >
                  {error}
                </InfoBanner>
              ) : null}

              {google?.enabled ? (
                <View style={{ marginTop: 16 }}>
                  <GoogleAuthButton onError={setError} />
                  <View style={styles.divider}>
                    <View style={[styles.dividerLine, { backgroundColor: themeColors.border }]} />
                    <Text style={[styles.dividerText, { color: themeColors.subtle }]}>
                      OR USE YOUR EMAIL
                    </Text>
                    <View style={[styles.dividerLine, { backgroundColor: themeColors.border }]} />
                  </View>
                </View>
              ) : null}

              <View style={{ marginTop: 16 }}>
                <Input
                  label="Email address"
                  value={form.email}
                  onChangeText={(email) => setForm((previous) => ({ ...previous, email }))}
                  placeholder="Enter email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                />
                <Input
                  label="Password"
                  value={form.password}
                  onChangeText={(password) => setForm((previous) => ({ ...previous, password }))}
                  placeholder="Enter your password"
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password"
                />
                <Button size="lg" loading={loading} onPress={submit} icon={<Ionicons name="log-in-outline" size={18} color={colors.white} />}>
                  Sign in
                </Button>
              </View>

              <Pressable onPress={() => navigation.navigate('Register')} style={styles.registerLink}>
                <Text style={styles.registerText}>
                  New to Kosowe?{' '}
                  <Text style={styles.registerHighlight}>
                    Start your {trialSessions}-session ({trialTerms}-term) free trial
                  </Text>
                </Text>
              </Pressable>
            </View>

            <Text style={styles.footer}>
              Kosowe by RainIO Technologies Limited · Built for Nigerian schools
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = createThemedStyles(() => ({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 28 },
  hero: { marginBottom: 22 },
  heroTitle: {
    marginTop: 20,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: colors.white,
    maxWidth: 360,
  },
  heroText: {
    marginTop: 9,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: 'rgba(216,239,226,0.62)',
    maxWidth: 340,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    ...shadow,
  },
  cardEyebrow: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.brand700,
  },
  cardTitle: {
    marginTop: 4,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 23,
    letterSpacing: -0.6,
    color: colors.text,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: fonts.bold, fontSize: 8.5, letterSpacing: 1.2 },
  registerLink: { marginTop: 18, alignItems: 'center' },
  registerText: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, textAlign: 'center' },
  registerHighlight: { fontFamily: fonts.bold, color: colors.brand700 },
  footer: {
    marginTop: 18,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 9.5,
    color: 'rgba(216,239,226,0.35)',
  },
}));
