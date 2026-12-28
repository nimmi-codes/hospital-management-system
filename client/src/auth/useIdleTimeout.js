import { useEffect } from 'react';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const ACTIVITY_KEY = 'hms.lastActivity';
const PING_EVERY_MS = 30 * 1000;
const CHECK_EVERY_MS = 5 * 1000;
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];

// Signs out after the idle limit. The time of the last activity is shared by all
// tabs, and the server is told about activity so that typing keeps you signed in.
export function useIdleTimeout() {
  const { sessionTimeoutMinutes, logout, signOut } = useAuth();

  useEffect(() => {
    const limit = sessionTimeoutMinutes * 60 * 1000;
    let lastPing = Date.now();
    let lastWrite = 0;
    let expired = false;

    const lastActivity = () => Number(localStorage.getItem(ACTIVITY_KEY));
    const touch = () => {
      lastWrite = Date.now();
      localStorage.setItem(ACTIVITY_KEY, String(lastWrite));
    };

    const expireIfIdle = () => {
      if (expired || Date.now() - lastActivity() < limit) return expired;
      expired = true;
      const notice = `You were signed out after ${sessionTimeoutMinutes} minutes of inactivity.`;
      // Leave the screen even if the server cannot be reached.
      logout(notice).catch(() => signOut(notice));
      return true;
    };

    const onActivity = () => {
      // Checked first, so that waking a sleeping computer does not revive the session.
      if (expireIfIdle()) return;
      const now = Date.now();
      if (now - lastWrite > 1000) touch();
      if (now - lastPing > PING_EVERY_MS) {
        lastPing = now;
        api('/auth/ping', { method: 'POST' }).catch(() => {});
      }
    };

    touch();
    EVENTS.forEach((name) => window.addEventListener(name, onActivity, { capture: true, passive: true }));
    const timer = setInterval(expireIfIdle, CHECK_EVERY_MS);
    return () => {
      EVENTS.forEach((name) => window.removeEventListener(name, onActivity, { capture: true }));
      clearInterval(timer);
    };
    // Set up once per signed-in session.
  }, [sessionTimeoutMinutes]);
}
