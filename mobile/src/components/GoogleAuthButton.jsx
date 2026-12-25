import { useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './UI';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { requestGoogleLoginCode } from '../lib/googleAuth';
import { fonts, createThemedStyles } from '../theme';

export function GoogleAuthButton({
  mode = 'signin',
  signup,
  disabled = false,
  onError,
  onSuccess,
}) {
  const { google, completeGoogleLogin } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);

  // The API callback must be public HTTPS for Google to complete the mobile hand-off.
  const callbackReady = String(google?.redirectUri || '').startsWith('https://');
  if (!google?.enabled) return null;

  async function press() {
    setLoading(true);
    try {
      const result = await requestGoogleLoginCode({
        signup: mode === 'signup' ? signup : undefined,
      });
      if (!result) return;
      const data = await completeGoogleLogin(result.code, result.appState);
      onSuccess?.(data);
    } catch (error) {
      onError?.(error?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View>
      <Button
        variant="secondary"
        size="lg"
        loading={loading}
        disabled={disabled || !callbackReady}
        onPress={press}
        icon={<Ionicons name="logo-google" size={18} color={colors.text} />}
      >
        {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
      </Button>
      {!callbackReady ? (
        <Text style={[styles.setupHint, { color: colors.muted }]}>
          Google sign-in needs a public HTTPS API callback. Configure API_PUBLIC_URL or
          GOOGLE_REDIRECT_URI on the server, then register that callback URL with Google.
        </Text>
      ) : null}
    </View>
  );
}

const styles = createThemedStyles(() => ({
  setupHint: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
  },
}));
