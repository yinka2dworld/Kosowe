import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './UI';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { requestGoogleLoginCode } from '../lib/googleAuth';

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

  // The mobile OAuth hand-off needs a public HTTPS callback. Keep the button
  // hidden until the API is reachable through HTTPS rather than failing on tap.
  const callbackReady = String(google?.redirectUri || '').startsWith('https://');
  if (!google?.enabled || !callbackReady) return null;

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
    <Button
      variant="secondary"
      size="lg"
      loading={loading}
      disabled={disabled}
      onPress={press}
      icon={<Ionicons name="logo-google" size={18} color={colors.text} />}
    >
      {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
    </Button>
  );
}
