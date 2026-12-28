import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCsrfToken, setSignedOutHandler } from '../api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  // status: loading | error | signedOut | signedIn
  const [state, setState] = useState({ status: 'loading' });

  const signIn = useCallback((data) => {
    setCsrfToken(data.csrfToken);
    setState({ status: 'signedIn', ...data });
  }, []);

  const signOut = useCallback((notice) => {
    setCsrfToken(null);
    setState({ status: 'signedOut', notice });
  }, []);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      signIn(await api('/auth/me'));
    } catch (error) {
      if (error.status === 401) {
        signOut(error.code === 'UNAUTHENTICATED' ? undefined : error.message);
      } else {
        setState({ status: 'error', error: error.message });
      }
    }
  }, [signIn, signOut]);

  useEffect(() => {
    // Only a signed-in user needs to be told the session is over.
    setSignedOutHandler((error) =>
      setState((current) =>
        current.status === 'signedIn' ? { status: 'signedOut', notice: error.message } : current,
      ),
    );
    load();
  }, [load]);

  const login = async (username, password) => {
    signIn(await api('/auth/login', { method: 'POST', body: { username, password } }));
  };

  const logout = async (notice) => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch (error) {
      // Already signed out on the server is fine; otherwise tell the user.
      if (error.status !== 401) throw error;
    }
    signOut(notice);
  };

  const value = { ...state, login, logout, signIn, signOut, reload: load };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
