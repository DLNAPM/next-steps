import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings, DEFAULT_INACTIVITY_TIMEOUT_MINUTES } from '../contexts/SettingsContext';

export const INACTIVITY_LOGOUT_STORAGE_KEY = 'nextsteps_inactivity_logged_out';
const WARNING_DURATION_SECONDS = 120; // 2 minutes warning countdown before automatic log-off
const WARNING_DURATION_MS = WARNING_DURATION_SECONDS * 1000;

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function InactivityMonitor() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(WARNING_DURATION_SECONDS);

  const lastActivityRef = useRef<number>(Date.now());
  const warningOpenRef = useRef<boolean>(false);
  const warningDeadlineRef = useRef<number | null>(null);
  const isLoggingOutRef = useRef<boolean>(false);
  const lastThrottleRef = useRef<number>(0);

  const timeoutMinutes =
    typeof settings.inactivityTimeoutMinutes === 'number'
      ? settings.inactivityTimeoutMinutes
      : DEFAULT_INACTIVITY_TIMEOUT_MINUTES;

  const isEnabled = Boolean(user) && timeoutMinutes > 0;

  const performAutoLogout = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    warningOpenRef.current = false;
    warningDeadlineRef.current = null;
    setShowWarning(false);

    try {
      window.sessionStorage.setItem(INACTIVITY_LOGOUT_STORAGE_KEY, 'true');
    } catch {
      // Ignore sessionStorage errors
    }

    try {
      await logout();
    } catch (err) {
      console.error('Error during automatic inactivity log-off:', err);
    } finally {
      isLoggingOutRef.current = false;
      navigate('/login', { replace: true });
    }
  }, [logout, navigate]);

  const resetInactivityTimer = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    warningOpenRef.current = false;
    warningDeadlineRef.current = null;
    setShowWarning(false);
    setRemainingSeconds(WARNING_DURATION_SECONDS);
  }, []);

  // Reset timers whenever user login state or configured timeout changes
  useEffect(() => {
    isLoggingOutRef.current = false;
    resetInactivityTimer();
  }, [user?.uid, timeoutMinutes, resetInactivityTimer]);

  // Listen for user interaction to reset activity timestamp (only while warning is NOT active)
  useEffect(() => {
    if (!isEnabled) return;

    const handleUserActivity = () => {
      if (warningOpenRef.current || isLoggingOutRef.current) return;
      const now = Date.now();
      if (now - lastThrottleRef.current >= 1000) {
        lastThrottleRef.current = now;
        lastActivityRef.current = now;
      }
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
      'pointerdown',
    ];

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    });

    return () => {
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleUserActivity);
      });
    };
  }, [isEnabled]);

  // Core wall-clock monitor: checks inactivity elapsed time and 2-minute countdown accurately even across background tabs
  useEffect(() => {
    if (!isEnabled) return;

    const timeoutMs = timeoutMinutes * 60 * 1000;

    const evaluateTimer = () => {
      if (isLoggingOutRef.current) return;
      const now = Date.now();

      if (!warningOpenRef.current) {
        const elapsed = now - lastActivityRef.current;
        if (elapsed >= timeoutMs) {
          const deadline = lastActivityRef.current + timeoutMs + WARNING_DURATION_MS;
          if (now >= deadline) {
            performAutoLogout();
            return;
          }
          warningOpenRef.current = true;
          warningDeadlineRef.current = deadline;
          setRemainingSeconds(Math.max(1, Math.ceil((deadline - now) / 1000)));
          setShowWarning(true);
        }
      } else {
        const deadline = warningDeadlineRef.current ?? now + WARNING_DURATION_MS;
        const msLeft = deadline - now;
        if (msLeft <= 0) {
          setRemainingSeconds(0);
          performAutoLogout();
        } else {
          setRemainingSeconds(Math.ceil(msLeft / 1000));
        }
      }
    };

    const intervalId = window.setInterval(evaluateTimer, 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        evaluateTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isEnabled, timeoutMinutes, performAutoLogout]);

  if (!showWarning || !isEnabled) {
    return null;
  }

  const progressPct = Math.max(0, Math.min(100, (remainingSeconds / WARNING_DURATION_SECONDS) * 100));
  const isUrgent = remainingSeconds <= 30;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="inactivity-notice-title"
      aria-describedby="inactivity-notice-description"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Accent Bar */}
        <div className={isUrgent ? 'h-1.5 w-full bg-rose-600' : 'h-1.5 w-full bg-amber-500'} />

        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start gap-3.5">
            <div
              className={
                isUrgent
                  ? 'w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0'
                  : 'w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0'
              }
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 id="inactivity-notice-title" className="text-lg font-bold text-slate-900 leading-snug">
                Automatic Log-Off Notice
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inactive for {timeoutMinutes} {timeoutMinutes === 1 ? 'minute' : 'minutes'}
              </p>
            </div>
          </div>

          {/* Live 2-Minute Countdown Block */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                Time remaining before log-off
              </span>
              <span
                className={
                  isUrgent
                    ? 'text-lg font-bold font-mono tabular-nums text-rose-600'
                    : 'text-lg font-bold font-mono tabular-nums text-amber-700'
                }
              >
                {formatCountdown(remainingSeconds)}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ease-linear ${
                  isUrgent ? 'bg-rose-600' : 'bg-amber-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Warning Copy */}
          <p id="inactivity-notice-description" className="text-sm text-slate-700 leading-relaxed">
            If you do not interact with the app within <strong className="text-slate-900">2 minutes</strong>, the app will automatically log you off and{' '}
            <strong className="text-rose-700">all unsaved activity will be lost</strong>. Click{' '}
            <strong className="text-slate-900">OK</strong> to reset the inactivity timer and stay signed in.
          </p>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={performAutoLogout}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-500" />
              Log Off Now
            </button>
            <button
              type="button"
              autoFocus
              onClick={resetInactivityTimer}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 rounded-xl transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
