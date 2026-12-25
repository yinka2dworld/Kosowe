import { DeviceEventEmitter } from 'react-native';
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  loadTokens,
  saveTokens,
  setSessionListener,
} from '../lib/session';
import { disableMobilePush } from '../lib/notifications';

const AuthContext = createContext(null);

const emptyState = {
  user: null,
  school: null,
  current: null,
  staff: null,
  loading: true,
};

export function AuthProvider({ children }) {
  const [state, setState] = useState(emptyState);
  const [google, setGoogle] = useState({ enabled: false, redirectUri: '' });
  // Defaults mirror the API: one full session (three terms, 270 days) free.
  const [trial, setTrial] = useState({ days: 270, terms: 3, sessions: 1 });

  useEffect(() => {
    let active = true;

    api
      .get('/auth/config')
      .then((data) => {
        if (!active) return;
        setGoogle({
          enabled: Boolean(data?.google?.enabled),
          redirectUri: data?.google?.redirectUri || '',
        });
        const days = Number(data?.trialDays);
        if (days > 0) {
          const terms = Number(data?.trialTerms);
          const sessions = Number(data?.trialSessions);
          setTrial({
            days,
            terms: terms > 0 ? terms : Math.max(1, Math.round(days / 90)),
            sessions: sessions > 0 ? sessions : 1,
          });
        }
      })
      .catch(() => {
        // Password auth still works if the capabilities endpoint is unreachable.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      await loadTokens();
      if (!getAccessToken()) {
        if (active) setState((previous) => ({ ...previous, loading: false }));
        return;
      }

      try {
        const data = await api.get('/auth/me');
        if (!active) return;
        setState({
          user: data.user,
          school: data.school,
          current: data.current || null,
          staff: data.staff || null,
          loading: false,
        });
      } catch {
        await clearTokens();
        if (active) setState({ ...emptyState, loading: false });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSessionListener((data) => {
      if (!data) {
        setState({ ...emptyState, loading: false });
        return;
      }
      setState((previous) => ({
        ...previous,
        user: data.user || previous.user,
        school: data.school || previous.school,
      }));
    });
    return () => setSessionListener(null);
  }, []);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      'kosowe:subscription-required',
      () => {
        api
          .get('/auth/me')
          .then((data) => {
            setState((previous) => ({
              ...previous,
              user: data.user || previous.user,
              school: data.school || previous.school,
              current: data.current || previous.current,
              staff: data.staff || previous.staff,
            }));
          })
          .catch(() => {});
      }
    );
    return () => subscription.remove();
  }, []);

  async function applyAuth(data) {
    await saveTokens(data.accessToken, data.refreshToken);
    setState({
      user: data.user,
      school: data.school,
      current: null,
      staff: null,
      loading: false,
    });
    api
      .get('/auth/me')
      .then((me) => {
        setState((previous) => ({
          ...previous,
          user: me.user || previous.user,
          school: me.school || previous.school,
          current: me.current || null,
          staff: me.staff || null,
        }));
      })
      .catch(() => {});
    return data;
  }

  async function login(email, password) {
    const data = await api.post(
      '/auth/login',
      { email: email.trim(), password },
      { auth: false, retry: false }
    );
    return applyAuth(data);
  }

  async function register(payload) {
    const data = await api.post('/auth/register-school', payload, {
      auth: false,
      retry: false,
    });
    return applyAuth(data);
  }

  async function completeGoogleLogin(code, appState) {
    const data = await api.post(
      '/auth/google/exchange',
      { code, appState },
      { auth: false, retry: false }
    );
    return applyAuth(data);
  }

  async function loginWithGoogle(credential, registration) {
    const body = registration ? { credential, ...registration } : { credential };
    const data = await api.post('/auth/google', body, { auth: false, retry: false });
    return applyAuth(data);
  }

  async function logout() {
    const token = getRefreshToken();
    try {
      await disableMobilePush();
    } catch (error) {
      console.warn('[notifications] Could not unregister this device:', error.message);
    }
    if (token) {
      api.post('/auth/logout', { refreshToken: token }, { auth: false, retry: false }).catch(() => {});
    }
    await clearTokens();
    setState({ ...emptyState, loading: false });
  }

  async function refreshMe() {
    const data = await api.get('/auth/me');
    setState((previous) => ({
      ...previous,
      user: data.user || previous.user,
      school: data.school || previous.school,
      current: data.current || previous.current,
      staff: data.staff || previous.staff,
    }));
    return data;
  }

  function setSchool(school) {
    setState((previous) => ({ ...previous, school: school || previous.school }));
  }

  return (
    <AuthContext.Provider
      value={{
        ...state,
        google,
        trialDays: trial.days,
        trialTerms: trial.terms,
        trialSessions: trial.sessions,
        login,
        register,
        completeGoogleLogin,
        loginWithGoogle,
        logout,
        refreshMe,
        setSchool,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
