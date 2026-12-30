import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AlarmTone, AppSettings, SessionId, TimeFormat } from '../types/forex';
import {
  DEFAULT_SESSIONS,
  DISPLAY_TIMEZONE_OPTIONS,
  SESSION_ORDER,
} from '../lib/timezone';
import { runTimezoneTestSuite } from '../lib/timezoneTests';
import { playAlarmTone } from '../lib/audio';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsPanelProps {
  settings: AppSettings;
  soundReady: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  isOnline: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onEnableSound: () => void;
  onRequestNotification: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  soundReady,
  notificationPermission,
  isOnline,
  onUpdateSettings,
  onEnableSound,
  onRequestNotification,
}) => {
  const [testRunNonce, setTestRunNonce] = useState(0);
  const testResults = useMemo(() => {
    void testRunNonce;
    return runTimezoneTestSuite();
  }, [testRunNonce]);

  const passedCount = testResults.filter((t) => t.passed).length;

  const updateTimeFormat = (timeFormat: TimeFormat) => {
    onUpdateSettings({ ...settings, timeFormat });
  };

  const updateSessionHours = (
    id: SessionId,
    field: 'openTime' | 'closeTime',
    value: string
  ) => {
    onUpdateSettings({
      ...settings,
      sessions: {
        ...settings.sessions,
        [id]: {
          ...settings.sessions[id],
          [field]: value,
        },
      },
    });
  };

  const resetSessions = () => {
    onUpdateSettings({
      ...settings,
      sessions: {
        sydney: { ...DEFAULT_SESSIONS.sydney },
        tokyo: { ...DEFAULT_SESSIONS.tokyo },
        london: { ...DEFAULT_SESSIONS.london },
        newyork: { ...DEFAULT_SESSIONS.newyork },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Settings</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Preferences are saved locally in your browser via localStorage.
        </p>
      </div>

      {/* Display Preferences */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <h3 className="text-base font-semibold text-slate-100">Display &amp; Time</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-2">Clock Format</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {(['24h', '12h'] as TimeFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => updateTimeFormat(fmt)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    settings.timeFormat === fmt
                      ? 'bg-teal-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {fmt === '24h' ? '24-Hour (Default)' : '12-Hour (AM/PM)'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="settings-display-tz" className="block text-xs font-medium text-slate-300 mb-2">
              Reference Display Timezone
            </label>
            <select
              id="settings-display-tz"
              value={settings.displayTimeZone}
              onChange={(e) =>
                onUpdateSettings({ ...settings, displayTimeZone: e.target.value })
              }
              className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
            >
              {DISPLAY_TIMEZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-800/80 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-200">Show seconds on main clocks</div>
            <div className="text-xs text-slate-400">Live ticking seconds for India &amp; New York</div>
          </div>
          <input
            type="checkbox"
            checked={settings.showSeconds}
            onChange={(e) => onUpdateSettings({ ...settings, showSeconds: e.target.checked })}
            className="w-4 h-4 accent-teal-500 cursor-pointer"
          />
        </label>
      </section>

      {/* Configurable Session Hours */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">Session Hours (Local Time)</h3>
            <p className="mt-1 text-xs text-slate-400 max-w-2xl leading-relaxed">
              Default hours follow conventional interbank reference windows (Mon–Fri local business
              days). Actual liquidity and broker session schedules vary by provider and holiday.
            </p>
          </div>
          <button
            type="button"
            onClick={resetSessions}
            className="min-h-[38px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="divide-y divide-slate-800/80">
          {SESSION_ORDER.map((id) => {
            const cfg = settings.sessions[id];
            return (
              <div
                key={id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.color }}
                      aria-hidden="true"
                    />
                    <span>{cfg.city}</span>
                  </div>
                  <div className="text-xs text-slate-500">{cfg.timeZone}</div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label={`${cfg.city} open time`}
                    value={cfg.openTime}
                    onChange={(e) => updateSessionHours(id, 'openTime', e.target.value)}
                    className="min-h-[40px] rounded-lg bg-slate-900 border border-slate-700/80 px-2.5 text-sm font-mono text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
                  />
                  <span className="text-xs text-slate-500">to</span>
                  <input
                    type="time"
                    aria-label={`${cfg.city} close time`}
                    value={cfg.closeTime}
                    onChange={(e) => updateSessionHours(id, 'closeTime', e.target.value)}
                    className="min-h-[40px] rounded-lg bg-slate-900 border border-slate-700/80 px-2.5 text-sm font-mono text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Audio, Notifications & Default Tone */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-100">Sound &amp; Notifications</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-default-tone" className="block text-xs font-medium text-slate-300 mb-2">
              Default Alarm Tone
            </label>
            <div className="flex items-center gap-2">
              <select
                id="settings-default-tone"
                value={settings.defaultTone}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, defaultTone: e.target.value as AlarmTone })
                }
                className="flex-1 min-h-[42px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
              >
                <option value="chime">Terminal Chime</option>
                <option value="pulse">Soft Pulse</option>
                <option value="bell">Crisp Bell</option>
              </select>
              <button
                type="button"
                onClick={() => void playAlarmTone(settings.defaultTone)}
                className="min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Play</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onEnableSound}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Volume2 className="w-4 h-4 text-teal-400" aria-hidden="true" />
                <span>{soundReady ? 'Test Sound (Ready)' : 'Enable & Test Sound'}</span>
              </button>
              <button
                type="button"
                onClick={onRequestNotification}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Bell className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <span>
                  {notificationPermission === 'granted'
                    ? 'Notifications Allowed'
                    : notificationPermission === 'denied'
                    ? 'Notifications Blocked'
                    : 'Request Notification Permission'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* PWA Install & Offline Readiness */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">Install App &amp; Offline Mode</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Connection: {isOnline ? 'Online' : 'Offline (cached app active)'} · All clocks and
              calculations work completely offline with zero external APIs.
            </p>
          </div>
          <PWAInstallButton showFallbackGuide />
        </div>

        <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-400 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-200 mb-1">Android (Chrome / Edge)</div>
            <p>
              Tap <span className="text-slate-200">Install App</span> above or open the browser menu
              and pick <span className="text-slate-200">Add to Home screen / Install app</span>.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-200 mb-1">Desktop &amp; iOS Safari</div>
            <p>
              On Chrome/Edge desktop, click the install icon in the address bar. On iPhone/iPad
              Safari, tap <span className="text-slate-200">Share → Add to Home Screen</span>.
            </p>
          </div>
        </div>
      </section>

      {/* Built-in Timezone, DST & Weekend Test Suite */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-400" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-100">
                Timezone &amp; DST Calculation Tests
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {passedCount} / {testResults.length} assertions passed across DST transitions,
              weekends, and cross-midnight date boundaries.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTestRunNonce((n) => n + 1)}
            className="min-h-[38px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-teal-300 whitespace-nowrap cursor-pointer transition-colors"
          >
            Re-run Tests
          </button>
        </div>

        <div className="divide-y divide-slate-800/70">
          {testResults.map((res) => (
            <div key={res.id} className="py-3 flex items-start gap-3">
              {res.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium text-slate-200">{res.name}</span>
                  <span className="text-xs text-slate-500">· {res.category}</span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  Actual: <span className={res.passed ? 'text-emerald-300' : 'text-rose-300'}>{res.actual}</span>
                </div>
                <div className="text-xs text-slate-500">{res.note}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
