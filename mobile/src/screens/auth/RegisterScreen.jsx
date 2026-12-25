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
import { useToast } from '../../context/ToastContext';
import { Button, InfoBanner, Input, SelectField } from '../../components/UI';
import { GoogleAuthButton } from '../../components/GoogleAuthButton';
import { Logo } from '../../components/Brand';
import { colors, fonts, radius, shadow, createThemedStyles } from '../../theme';
import { useTheme } from '../../context/ThemeContext';

const schoolTypes = [
  { value: 'combined', label: 'Combined school' },
  { value: 'primary', label: 'Primary school' },
  { value: 'secondary', label: 'Secondary school' },
  { value: 'nursery', label: 'Nursery / early years' },
];

export default function RegisterScreen() {
  const { colors: themeColors } = useTheme();
  const { register, google, trialDays, trialTerms, trialSessions } = useAuth();
  const navigation = useNavigation();
  const { show } = useToast();
  const [form, setForm] = useState({
    schoolName: '',
    schoolType: 'combined',
    phone: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const termWord = trialTerms === 1 ? 'term' : 'terms';
  const welcomeMessage = `Welcome to Kosowe by RainIO Technologies Limited! Your ${trialSessions}-session (${trialTerms}-term) free trial has started.`;

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    const required = ['schoolName', 'phone', 'firstName', 'lastName', 'email', 'password'];
    if (required.some((key) => !String(form[key]).trim())) {
      setError('Fill in every required field to create your school.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await register({
        schoolName: form.schoolName.trim(),
        schoolType: form.schoolType,
        phone: form.phone.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      show(data?.message || welcomeMessage, 'success');
    } catch (requestError) {
      setError(requestError?.message || 'Unable to create your school. Please try again.');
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
            <View style={styles.topBar}>
              <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                <Ionicons name="arrow-back" size={19} color={colors.white} />
              </Pressable>
              <Logo light size={34} showTagline={false} />
            </View>

            <View style={styles.intro}>
              <View style={styles.trialPill}>
                <Ionicons name="sparkles" size={12} color="#f6c453" />
                <Text style={styles.trialText}>{trialSessions}-session ({trialTerms}-term) free trial · no card required</Text>
              </View>
              <Text style={styles.title}>Set up your school in minutes.</Text>
              <Text style={styles.subtitle}>
                Create the admin account for your school. Every module is unlocked for your first{' '}
                {trialSessions === 1 ? 'full session' : `${trialSessions} full sessions`} (
                {trialTerms} {termWord}, {trialDays} days) — you only pay when you are ready to
                stay.
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              {error ? (
                <InfoBanner
                  toneName="danger"
                  icon="alert-circle"
                  style={{ marginBottom: 14 }}
                >
                  {error}
                </InfoBanner>
              ) : null}

              {google?.enabled ? (
                <View style={styles.googleBlock}>
                  <GoogleAuthButton
                    mode="signup"
                    disabled={!form.schoolName.trim() || !form.phone.trim() || loading}
                    signup={{
                      schoolName: form.schoolName.trim(),
                      schoolType: form.schoolType,
                      phone: form.phone.trim(),
                      firstName: form.firstName.trim() || undefined,
                      lastName: form.lastName.trim() || undefined,
                    }}
                    onError={setError}
                    onSuccess={() => show(welcomeMessage, 'success')}
                  />
                  <Text style={[styles.googleHint, { color: themeColors.muted }]}>
                    Uses your Google name and email. Enter the school name and school phone below
                    first.
                  </Text>
                  <View style={styles.divider}>
                    <View style={[styles.dividerLine, { backgroundColor: themeColors.border }]} />
                    <Text style={[styles.dividerText, { color: themeColors.subtle }]}>
                      OR CREATE AN ACCOUNT WITH EMAIL
                    </Text>
                    <View style={[styles.dividerLine, { backgroundColor: themeColors.border }]} />
                  </View>
                </View>
              ) : null}

              <Text style={[styles.sectionLabel, { color: themeColors.brand600 }]}>School details</Text>
              <Input
                label="School name *"
                value={form.schoolName}
                onChangeText={update('schoolName')}
                placeholder="Enter school name"
                autoCapitalize="words"
              />
              <SelectField
                label="School type"
                value={form.schoolType}
                options={schoolTypes}
                onChange={update('schoolType')}
              />
              <Input
                label="School phone *"
                value={form.phone}
                onChangeText={update('phone')}
                placeholder="Enter school phone"
                keyboardType="phone-pad"
              />

              <Text style={[styles.sectionLabel, { marginTop: 6 }]}>Your admin account</Text>
              <View style={styles.row}>
                <Input
                  label="First name *"
                  value={form.firstName}
                  onChangeText={update('firstName')}
                  placeholder="Enter first name"
                  autoCapitalize="words"
                  style={styles.rowField}
                />
                <Input
                  label="Last name *"
                  value={form.lastName}
                  onChangeText={update('lastName')}
                  placeholder="Enter last name"
                  autoCapitalize="words"
                  style={styles.rowField}
                />
              </View>
              <Input
                label="Email address *"
                value={form.email}
                onChangeText={update('email')}
                placeholder="Enter email address"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Input
                label="Password *"
                value={form.password}
                onChangeText={update('password')}
                placeholder="Create a strong password"
                secureTextEntry
                hint="At least 8 characters with upper and lower case letters, a number and a symbol."
              />
              <Button size="lg" loading={loading} onPress={submit} style={{ marginTop: 4 }}>
                Create my school account
              </Button>
              <Text style={styles.terms}>
                By creating an account you agree to the Kosowe terms of service and privacy policy.
                Kosowe is a product of RainIO Technologies Limited.
              </Text>
            </View>

            <Pressable onPress={() => navigation.goBack()} style={styles.signInLink}>
              <Text style={styles.signInText}>
                Already have an account? <Text style={styles.signInHighlight}>Sign in</Text>
              </Text>
            </Pressable>
            <Text style={styles.footer}>Built by RainIO Technologies Limited</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = createThemedStyles(() => ({
  root: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 28 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { marginBottom: 18 },
  trialPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(240,180,41,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(240,180,41,0.28)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  trialText: { fontFamily: fonts.semibold, fontSize: 9.5, color: '#f6d38a' },
  title: {
    marginTop: 12,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: colors.white,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: 'rgba(216,239,226,0.6)',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    ...shadow,
  },
  googleBlock: { marginBottom: 18 },
  googleHint: {
    marginTop: 9,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    lineHeight: 15,
    textAlign: 'center',
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: fonts.bold, fontSize: 8.5, letterSpacing: 1.1 },
  sectionLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.brand700,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', gap: 10 },
  rowField: { flex: 1 },
  terms: {
    marginTop: 12,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    lineHeight: 15,
    color: colors.subtle,
    textAlign: 'center',
  },
  signInLink: { marginTop: 18, alignItems: 'center' },
  signInText: { fontFamily: fonts.regular, fontSize: 12, color: 'rgba(216,239,226,0.65)' },
  signInHighlight: { fontFamily: fonts.bold, color: colors.white },
  footer: {
    marginTop: 14,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 9,
    color: 'rgba(216,239,226,0.4)',
  },
}));
