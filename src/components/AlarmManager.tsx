import React from 'react';
import {
  Bell,
  BellOff,
  Edit3,
  Info,
  Play,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlarmItem, SessionConfig, SessionId, TimeFormat } from '../types/forex';
import { getAlarmSummaryLabel, resolveNextAlarmTrigger } from '../lib/alarms';
import { formatCountdown, formatShortDateInZone, formatTimeInZone, getTimeZoneAbbr } from '../lib/timezone';

interface AlarmManagerProps {
  alarms: AlarmItem[];
  sessions: Record<SessionId, SessionConfig>;
  nowMs: number;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  soundReady: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  onEnableSound: () => void;
  onRequestNotification: () => void;
  onAddAlarm: () => void;
  onEditAlarm: (alarm: AlarmItem) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onTestAlarm: (alarm: AlarmItem) => void;
  onQuickTestAlarm: () => void;
}

export const AlarmManager: React.FC<AlarmManagerProps> = ({
  alarms,
  sessions,
  nowMs,
  displayTimeZone,
  timeFormat,
  soundReady,
  notificationPermission,
  onEnableSound,
  onRequestNotification,
  onAddAlarm,
  onEditAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onTestAlarm,
  onQuickTestAlarm,
}) => {
  const permLabel =
    notificationPermission === 'granted'
      ? 'Allowed'
      : notificationPermission === 'denied'
      ? 'Blocked in browser'
      : notificationPermission === 'unsupported'
      ? 'Unsupported'
      : 'Not enabled';

  return (
    <section aria-label="My Alarms" className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">My Alarms</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Stored locally in this browser · {alarms.filter((a) => a.enabled).length} of {alarms.length} active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onQuickTestAlarm}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-teal-300 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Test Alarm</span>
          </button>

          <button
            type="button"
            onClick={onAddAlarm}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Alarm</span>
          </button>
        </div>
      </div>

      {/* Sound & Notification Controls */}
      <div className="surface-panel rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              {soundReady ? (
                <Volume2 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span>Alarm Audio</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {soundReady ? 'Web Audio unlocked & ready.' : 'Click Enable / Test to unlock browser sound.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onEnableSound}
            className="min-h-[40px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-teal-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {soundReady ? 'Test Sound' : 'Enable Sound'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 md:border-l md:border-slate-800/80 md:pl-4 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              {notificationPermission === 'granted' ? (
                <Bell className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
              <span>Notifications</span>
              <span
                className={`text-xs font-medium ${
                  notificationPermission === 'granted'
                    ? 'text-emerald-400'
                    : notificationPermission === 'denied'
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              >
                · {permLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {notificationPermission === 'denied'
                ? 'Blocked in browser — re-enable Notifications in site settings.'
                : 'Only requested after you click Allow Alerts.'}
            </p>
          </div>
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestNotification}
              className="min-h-[40px] px-3.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 text-xs font-medium text-blue-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Allow Alerts
            </button>
          )}
        </div>
      </div>

      {/* Honest PWA limitation notice: Open vs Closed */}
      <div className="surface-panel rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-300 leading-relaxed">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p>
            <span className="font-semibold text-emerald-300">Works while app is open:</span>{' '}
            All session open/close, overlap start/end, custom one-time, daily repeat, advance
            alerts (5–30 min), snooze, in-app alert banners, Web Audio tones (once enabled), and
            browser notifications (once allowed).
          </p>
          <p className="text-slate-400">
            <span className="font-semibold text-amber-300">Not guaranteed when closed:</span>{' '}
            Ordinary local PWA timers cannot wake a fully closed browser, force-stopped app, or
            sleeping mobile tab. For guaranteed closed-app delivery, connect a server-backed Web
            Push service via the built-in push adapter later.
          </p>
        </div>
      </div>

      {/* Alarm List */}
      {alarms.length === 0 ? (
        <div className="surface-panel rounded-2xl p-8 text-center">
          <p className="text-base font-medium text-slate-200">No alarms configured yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Create an alert for London open, the London–New York overlap, or any custom time.
          </p>
          <button
            type="button"
            onClick={onAddAlarm}
            className="mt-4 min-h-[42px] px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create First Alarm</span>
          </button>
        </div>
      ) : (
        <div className="surface-panel rounded-2xl divide-y divide-slate-800/80">
          {alarms.map((alarm) => {
            const nextTrigger = alarm.enabled
              ? resolveNextAlarmTrigger(alarm, sessions, nowMs)
              : null;
            const summaryLabel = getAlarmSummaryLabel(alarm, sessions);
            const tzAbbr = nextTrigger
              ? getTimeZoneAbbr(nextTrigger.triggerUtc, displayTimeZone)
              : '';

            return (
              <div
                key={alarm.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                  alarm.enabled ? 'opacity-100' : 'opacity-60'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                      {alarm.label}
                    </h3>
                    <span className="text-xs text-slate-500">· {summaryLabel}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                    <span>{alarm.repeat === 'daily' ? 'Daily (weekdays for sessions)' : 'One-time'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {alarm.advanceMinutes === 0
                        ? 'At event time'
                        : `${alarm.advanceMinutes}m advance alert`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{alarm.soundEnabled ? `Sound (${alarm.tone})` : 'Silent'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{alarm.notificationEnabled ? 'Notification on' : 'In-app only'}</span>
                  </div>

                  {nextTrigger ? (
                    <div className="text-xs font-mono tabular-nums text-teal-300 pt-0.5">
                      Next ring: {formatShortDateInZone(nextTrigger.triggerUtc, displayTimeZone)}{' '}
                      {formatTimeInZone(nextTrigger.triggerUtc, displayTimeZone, timeFormat)} {tzAbbr}{' '}
                      <span className="text-slate-500">
                        (in {formatCountdown(Math.max(0, nextTrigger.triggerUtc - nowMs))})
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 pt-0.5">
                      {alarm.enabled ? 'Completed / no future trigger' : 'Disabled'}
                    </div>
                  )}
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTestAlarm(alarm)}
                    title="Test ring this alarm"
                    aria-label={`Test ring ${alarm.label}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-teal-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditAlarm(alarm)}
                    title="Edit alarm"
                    aria-label={`Edit ${alarm.label}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAlarm(alarm.id)}
                    title="Delete alarm"
                    aria-label={`Delete ${alarm.label}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={alarm.enabled}
                    aria-label={`Toggle ${alarm.label}`}
                    onClick={() => onToggleAlarm(alarm.id)}
                    className={`ml-1 relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      alarm.enabled ? 'bg-teal-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-slate-950 transition-transform ${
                        alarm.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
