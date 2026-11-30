import React, { createContext, useContext, useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrorHandler';
import { useAuth } from './AuthContext';

export const DEFAULT_INACTIVITY_TIMEOUT_MINUTES = 15;
const LOCAL_TIMEOUT_STORAGE_KEY = 'nextsteps_inactivity_timeout_minutes';

export interface UserSettings {
  logoUrl?: string;
  /** Number of inactive minutes before the 2-minute log-off notice appears. 0 disables auto log-off. */
  inactivityTimeoutMinutes?: number;
}

interface SettingsContextType {
  settings: UserSettings;
  updateSettings: (newSettings: Partial<UserSettings>) => Promise<void>;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

function readLocalTimeoutMinutes(): number | undefined {
  try {
    const raw = window.localStorage.getItem(LOCAL_TIMEOUT_STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.floor(parsed);
    }
  } catch {
    // Ignore storage access failures
  }
  return undefined;
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<UserSettings>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSettings({});
      setLoading(false);
      return;
    }

    if (user.isGuest || user.isDemo || !db) {
      const savedLocalTimeout = readLocalTimeoutMinutes();
      setSettings({
        inactivityTimeoutMinutes:
          savedLocalTimeout !== undefined ? savedLocalTimeout : DEFAULT_INACTIVITY_TIMEOUT_MINUTES,
      });
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(doc(db, 'user_settings', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as UserSettings;
        setSettings({
          ...data,
          inactivityTimeoutMinutes:
            typeof data.inactivityTimeoutMinutes === 'number'
              ? data.inactivityTimeoutMinutes
              : DEFAULT_INACTIVITY_TIMEOUT_MINUTES,
        });
      } else {
        setSettings({
          inactivityTimeoutMinutes: DEFAULT_INACTIVITY_TIMEOUT_MINUTES,
        });
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `user_settings/${user.uid}`);
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  const updateSettings = async (newSettings: Partial<UserSettings>) => {
    if (!user || user.isGuest || user.isDemo || !db) {
      if (typeof newSettings.inactivityTimeoutMinutes === 'number') {
        try {
          window.localStorage.setItem(
            LOCAL_TIMEOUT_STORAGE_KEY,
            String(newSettings.inactivityTimeoutMinutes)
          );
        } catch {
          // Ignore storage errors
        }
      }
      setSettings(prev => ({ ...prev, ...newSettings }));
      return;
    }

    try {
      const settingsRef = doc(db, 'user_settings', user.uid);
      await setDoc(settingsRef, newSettings, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `user_settings/${user.uid}`);
      throw error;
    }
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
