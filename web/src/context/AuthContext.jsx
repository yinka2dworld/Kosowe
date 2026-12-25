import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api.js';
import {
  clearSession,
  getAccessToken,
  getStoredSession,
  saveSession,
} from '../lib/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const stored = getStoredSession();
  const [session, setSession] = useState(stored);
  const [loading, setLoading] = useState(Boolean(stored?.accessToken));
  const [google, setGoogle] = useState({ enabled: false, clientId: '' });
  const [trial, setTrial] = useState({ days: 270, terms: 3, sessions: 1 });
  const trialDays = trial.days;
  const trialTerms = trial.terms;
  const trialSessions = trial.sessions;

  const applyMe = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    const next = saveSession({
      user: data.user,
      school: data.school,
      current: data.current,
      staff: data.staff || null,
    });
    setSession((previous) => ({ ...previous, ...next }));
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    if (!stored?.accessToken) {
      setLoading(false);
      return undefined;
    }
    applyMe()
      .catch(() => {
        if (active) {
          clearSession();
          setSession({
            user: null,
            school: null,
            current: null,
            staff: null,
            accessToken: '',
            refreshToken: '',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Runs once on mount; auth hydration is intentionally only on boot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/config')
      .then(({ data }) => {
        if (!active) return;
        setGoogle({
          enabled: Boolean(data?.google?.enabled),
          clientId: data?.google?.clientId || '',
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

  const persistAuth = useCallback((data) => {
    const next = saveSession({
      user: data.user,
      school: data.school,
      current: data.current,
      staff: data.staff || null,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    setSession({
      ...next,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return next;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password });
      persistAuth(data);
      // Hydrate term/school context after login. Students/parents are fine if it fails.
      applyMe().catch(() => {});
      return data;
    },
    [applyMe, persistAuth]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register-school', payload);
      persistAuth(data);
      applyMe().catch(() => {});
      return data;
    },
    [applyMe, persistAuth]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      const { data } = await api.post('/auth/google', { credential });
      persistAuth(data);
      applyMe().catch(() => {});
      return data;
    },
    [applyMe, persistAuth]
  );

  const registerWithGoogle = useCallback(
    async (credential, payload) => {
      const { data } = await api.post('/auth/google', { credential, ...payload });
      persistAuth(data);
      applyMe().catch(() => {});
      return data;
    },
    [applyMe, persistAuth]
  );

  const logout = useCallback(() => {
    const refreshToken = session.refreshToken;
    if (refreshToken) {
      void api.post('/auth/logout', { refreshToken }).catch(() => {
        // Local logout still succeeds if the server is unreachable.
      });
    }
    clearSession();
    setSession({
      user: null,
      school: null,
      current: null,
      staff: null,
      accessToken: '',
      refreshToken: '',
    });
  }, [session.refreshToken]);

  const setSchool = useCallback((school) => {
    setSession((previous) => {
      const next = { ...previous, school };
      const persisted = saveSession({ school });
      return { ...next, ...persisted };
    });
  }, []);

  const value = useMemo(
    () => ({
      ...session,
      loading,
      isAuthenticated: Boolean(session.user),
      isAdmin: session.user?.role === 'admin',
      isTeacher: session.user?.role === 'teacher',
      google,
      trialDays,
      trialTerms,
      trialSessions,
      trialSummary: `${trialSessions} session${trialSessions === 1 ? '' : 's'} (${trialTerms} term${trialTerms === 1 ? '' : 's'}, ${trialDays} days)`,
      login,
      register,
      loginWithGoogle,
      registerWithGoogle,
      logout,
      refreshMe: applyMe,
      setSchool,
    }),
    [
      session,
      loading,
      google,
      trial,
      trialDays,
      trialTerms,
      trialSessions,
      login,
      register,
      loginWithGoogle,
      registerWithGoogle,
      logout,
      applyMe,
      setSchool,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
