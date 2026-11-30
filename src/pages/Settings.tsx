import React, { useEffect, useRef, useState } from 'react';
import { useSettings, DEFAULT_INACTIVITY_TIMEOUT_MINUTES } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import {
  Upload,
  Image as ImageIcon,
  Trash2,
  AlertCircle,
  Lock,
  Sparkles,
  Clock,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import PremiumModal from '../components/PremiumModal';

const TIMEOUT_PRESETS = [
  { label: 'Off', value: 0 },
  { label: '5 min', value: 5 },
  { label: '10 min', value: 10 },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '60 min', value: 60 },
];

export default function Settings() {
  const { settings, updateSettings, loading } = useSettings();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [logoError, setLogoError] = useState<string | null>(null);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const configuredTimeout =
    typeof settings.inactivityTimeoutMinutes === 'number'
      ? settings.inactivityTimeoutMinutes
      : DEFAULT_INACTIVITY_TIMEOUT_MINUTES;

  const [timeoutInput, setTimeoutInput] = useState<string>(String(configuredTimeout));
  const [timeoutSaving, setTimeoutSaving] = useState(false);
  const [timeoutSaved, setTimeoutSaved] = useState(false);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);

  useEffect(() => {
    setTimeoutInput(String(configuredTimeout));
  }, [configuredTimeout]);

  const saveInactivityTimeout = async (minutesValue: number) => {
    if (!Number.isFinite(minutesValue) || minutesValue < 0 || minutesValue > 240) {
      setTimeoutError('Please enter a value between 0 (disabled) and 240 minutes.');
      return;
    }

    const rounded = Math.floor(minutesValue);
    setTimeoutSaving(true);
    setTimeoutError(null);
    setTimeoutSaved(false);
    try {
      await updateSettings({ inactivityTimeoutMinutes: rounded });
      setTimeoutInput(String(rounded));
      setTimeoutSaved(true);
      setTimeout(() => setTimeoutSaved(false), 3000);
    } catch (err) {
      console.error('Error saving inactivity timeout:', err);
      setTimeoutError('Failed to save auto log-off timer. Please try again.');
    } finally {
      setTimeoutSaving(false);
    }
  };

  const handleTimeoutFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(timeoutInput.trim());
    if (timeoutInput.trim() === '' || Number.isNaN(parsed)) {
      setTimeoutError('Please enter a valid number of minutes (0 to disable, or 1–240).');
      return;
    }
    saveInactivityTimeout(parsed);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 500 * 1024) {
      setLogoError('Logo file size must be less than 500KB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      updateSettings({ logoUrl: base64String })
        .then(() => setLogoError(null))
        .catch((err) => {
          console.error('Error saving logo:', err);
          setLogoError('Failed to save logo. Please try again.');
        });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    updateSettings({ logoUrl: '' }).catch((err) => {
      console.error('Error removing logo:', err);
      setLogoError('Failed to remove logo.');
    });
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <PremiumModal
        isOpen={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
        featureName="Print & Export Logo"
      />

      <div>
        <h2 className="text-3xl font-bold text-slate-900">Settings</h2>
        <p className="text-slate-500 mt-1">
          Manage your session security, auto log-off preferences, and report customizations.
        </p>
      </div>

      {/* Session Security & Auto Log-Off Timer */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Session Inactivity Auto Log-Off</h3>
              <p className="text-sm text-slate-500 mt-0.5">
                Automatically protect your financial vault when you step away. Before logging you off, the app shows a 2-minute notice so you can click OK to stay signed in.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0 pt-1">
            {configuredTimeout === 0
              ? 'Disabled'
              : `${configuredTimeout} ${configuredTimeout === 1 ? 'min' : 'mins'} + 2 min notice`}
          </span>
        </div>

        <div className="p-6 space-y-5">
          {timeoutError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{timeoutError}</span>
            </div>
          )}

          {timeoutSaved && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {configuredTimeout === 0
                  ? 'Automatic inactivity log-off has been disabled.'
                  : `Inactivity timer updated to ${configuredTimeout} ${
                      configuredTimeout === 1 ? 'minute' : 'minutes'
                    }.`}
              </span>
            </div>
          )}

          {/* Quick Presets */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Quick Inactivity Timeout Presets
            </label>
            <div className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
              {TIMEOUT_PRESETS.map((preset) => {
                const isActive = configuredTimeout === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    disabled={timeoutSaving}
                    onClick={() => saveInactivityTimeout(preset.value)}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Minutes Form */}
          <form onSubmit={handleTimeoutFormSubmit} className="pt-2 border-t border-slate-100">
            <label htmlFor="inactivity-minutes" className="block text-sm font-medium text-slate-700 mb-2">
              Custom Inactivity Duration (minutes)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative w-full sm:w-48">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="inactivity-minutes"
                  type="number"
                  min={0}
                  max={240}
                  step={1}
                  value={timeoutInput}
                  onChange={(e) => {
                    setTimeoutInput(e.target.value);
                    setTimeoutError(null);
                  }}
                  className="w-full pl-10 pr-16 py-2.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  placeholder="15"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                  mins
                </span>
              </div>
              <button
                type="submit"
                disabled={timeoutSaving}
                className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {timeoutSaving ? 'Saving...' : 'Save Timer'}
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
              Enter <span className="font-mono font-medium text-slate-700">1–240</span> minutes, or{' '}
              <span className="font-mono font-medium text-slate-700">0</span> to disable automatic log-off. When the inactivity period expires, a 2-minute countdown alert warns you that all unsaved activity will be lost unless you click <strong>OK</strong>.
            </p>
          </form>
        </div>
      </div>

      {/* Print & Export Logo */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <h3 className="text-lg font-bold text-slate-900">Print &amp; Export Logo</h3>
          <p className="text-sm text-slate-500 mt-1">
            Upload a logo to be used when printing or exporting Reports and AI Advisor Sessions.
          </p>
        </div>

        {!user?.isPremium ? (
          <div className="p-8 text-center flex flex-col items-center">
            <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-2">Premium Feature</h4>
            <p className="text-sm text-slate-600 max-w-md mb-6">
              Customizing your Print &amp; Export Logo is available exclusively to Premium members. Upgrade your account to personalize your reports and sessions.
            </p>
            <button
              type="button"
              onClick={() => setShowPremiumModal(true)}
              className="px-6 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Upgrade to Premium
            </button>
          </div>
        ) : (
          <div className="p-6">
            {logoError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{logoError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-8 items-start">
              <div className="flex-1 w-full">
                <div
                  className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer flex flex-col items-center justify-center min-h-[200px]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-8 h-8 text-slate-400 mb-3" />
                  <p className="text-sm font-medium text-slate-900">Click to upload logo</p>
                  <p className="text-xs text-slate-500 mt-1">PNG, JPG up to 500KB</p>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleLogoUpload}
                    accept="image/png, image/jpeg, image/jpg"
                    className="hidden"
                  />
                </div>
              </div>

              <div className="w-full sm:w-64 shrink-0 flex flex-col items-center">
                <p className="text-sm font-medium text-slate-700 mb-3 w-full text-left">Current Logo Preview</p>
                <div className="w-full aspect-video bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center p-4 relative overflow-hidden">
                  {settings.logoUrl ? (
                    <img
                      src={settings.logoUrl}
                      alt="Custom Logo"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400">
                      <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
                      <span className="text-xs">No logo set</span>
                    </div>
                  )}
                </div>

                {settings.logoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="mt-4 flex items-center gap-2 px-4 py-2 text-sm text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors w-full justify-center font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove Logo
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
