import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Globe2,
  Layers,
  Plus,
  Settings,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ActiveAlert,
  AlarmItem,
  AlarmTriggerType,
  AppSettings,
  NavTab,
  OverlapId,
  SessionId,
} from './types/forex';
import {
  formatCountdown,
  formatTimeInZone,
  getMarketSummary,
  getTimeZoneAbbr,
} from './lib/timezone';
import { loadAlarms, loadSettings, saveAlarms, saveSettings } from './lib/storage';
import { getAlarmSummaryLabel, resolveNextAlarmTrigger } from './lib/alarms';
import { isAudioUnlocked, playAlarmTone, unlockAudio } from './lib/audio';
import { dispatchLocalNotification } from './lib/pushAdapter';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { WorldClocks } from './components/WorldClocks';
import { CountdownBanner } from './components/CountdownBanner';
import { SessionCards } from './components/SessionCards';
import { SessionsView } from './components/SessionsView';
import { OverlapTimeline } from './components/OverlapTimeline';
import { AlarmManager } from './components/AlarmManager';
import { AlarmModal } from './components/AlarmModal';
import { SettingsPanel } from './components/SettingsPanel';
import { ActiveAlertBanner } from './components/ActiveAlertBanner';
import { PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Clock }> = [
  { id: 'overview', label: 'Overview', icon: Clock },
  { id: 'sessions', label: 'Sessions', icon: Globe2 },
  { id: 'timeline', label: 'Timeline', icon: Layers },
  { id: 'alarms', label: 'Alarms', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [soundReady, setSoundReady] = useState<boolean>(() => isAudioUnlocked());
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Alarm Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<AlarmItem | null>(null);
  const [modalPreset, setModalPreset] = useState<{
    type?: AlarmTriggerType;
    sessionId?: SessionId;
    overlapId?: OverlapId;
  } | null>(null);

  const isOnline = useOnlineStatus();
  const alarmsRef = useRef<AlarmItem[]>(alarms);
  const settingsRef = useRef<AppSettings>(settings);
  alarmsRef.current = alarms;
  settingsRef.current = settings;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist settings & alarms to localStorage
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveAlarms(alarms);
  }, [alarms]);

  // Live 1-second tick + alarm scheduler + tab visibility catch-up
  useEffect(() => {
    const tick = () => {
      const currentMs = Date.now();
      setNowMs(currentMs);

      const currentAlarms = alarmsRef.current;
      const currentSessions = settingsRef.current.sessions;
      let mutated = false;
      const nextAlarms = currentAlarms.map((alarm) => {
        if (!alarm.enabled) return alarm;
        const resolved = resolveNextAlarmTrigger(alarm, currentSessions, currentMs, 90000);
        if (!resolved) return alarm;

        const diff = currentMs - resolved.triggerUtc;
        // Fire when trigger time has been reached (within a 90s catch-up window) and not yet fired
        if (diff >= 0 && diff <= 90000 && alarm.lastTriggeredKey !== resolved.triggerKey) {
          mutated = true;
          const isSnooze = resolved.triggerKey.startsWith('snooze-');
          const detail = isSnooze
            ? 'Snoozed alarm reminder'
            : alarm.advanceMinutes > 0
            ? `${resolved.eventLabel} in ${alarm.advanceMinutes} minutes`
            : `${resolved.eventLabel} right now`;

          setActiveAlert({
            alarmId: alarm.id,
            label: alarm.label,
            detail,
            triggeredAtUtc: currentMs,
            tone: alarm.tone,
            soundEnabled: alarm.soundEnabled,
          });

          if (alarm.soundEnabled) {
            void playAlarmTone(alarm.tone).then((ok) => {
              if (ok) setSoundReady(true);
            });
          }
          if (alarm.notificationEnabled) {
            void dispatchLocalNotification(
              `FOREX CLOCK — ${alarm.label}`,
              detail,
              resolved.triggerKey
            );
          }

          return {
            ...alarm,
            lastTriggeredKey: resolved.triggerKey,
            snoozedUntilUtc: undefined,
            // One-time alarms always disable after firing (both initial ring and after snooze)
            enabled: alarm.repeat === 'once' ? false : alarm.enabled,
          };
        }

        return alarm;
      });

      if (mutated) {
        alarmsRef.current = nextAlarms;
        setAlarms(nextAlarms);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const marketSummary = useMemo(
    () => getMarketSummary(settings.sessions, nowMs, settings.timeFormat),
    [settings.sessions, nowMs, settings.timeFormat]
  );

  const handleEnableSound = useCallback(async () => {
    const unlocked = await unlockAudio();
    const played = await playAlarmTone(settings.defaultTone);
    setSoundReady(unlocked || played);
    showToast(unlocked || played ? 'Sound enabled and test tone played.' : 'Tap again to allow browser audio.');
  }, [settings.defaultTone, showToast]);

  const handleRequestNotification = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      showToast('Browser notifications are not supported on this device.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        showToast('Browser notifications enabled.');
        void dispatchLocalNotification(
          'FOREX CLOCK',
          'Notifications are enabled for active market session alarms.',
          'forex-clock-welcome'
        );
      } else if (result === 'denied') {
        showToast('Notifications blocked. Update permission in browser settings.');
      }
    } catch {
      showToast('Could not request notification permission.');
    }
  }, [showToast]);

  const openNewAlarmModal = (preset?: {
    type?: AlarmTriggerType;
    sessionId?: SessionId;
    overlapId?: OverlapId;
  }) => {
    setEditingAlarm(null);
    setModalPreset(preset ?? null);
    setModalOpen(true);
  };

  const handleSaveAlarm = (alarm: AlarmItem) => {
    setAlarms((prev) => {
      const idx = prev.findIndex((a) => a.id === alarm.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = alarm;
        return copy;
      }
      return [alarm, ...prev];
    });
    showToast(editingAlarm ? 'Alarm updated.' : 'Alarm created.');
  };

  const handleToggleAlarm = (id: string) => {
    setAlarms((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, enabled: !a.enabled, snoozedUntilUtc: undefined } : a
      )
    );
  };

  const handleDeleteAlarm = (id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
    showToast('Alarm deleted.');
  };

  const handleTestAlarm = (alarm: AlarmItem) => {
    const label = getAlarmSummaryLabel(alarm, settings.sessions);
    setActiveAlert({
      alarmId: alarm.id,
      label: alarm.label,
      detail: `Test alert · ${label}`,
      triggeredAtUtc: Date.now(),
      tone: alarm.tone,
      soundEnabled: alarm.soundEnabled,
    });
    if (alarm.soundEnabled) {
      void playAlarmTone(alarm.tone).then((ok) => setSoundReady(ok));
    }
    if (alarm.notificationEnabled && notificationPermission === 'granted') {
      void dispatchLocalNotification(
        `FOREX CLOCK — Test: ${alarm.label}`,
        `Test alert for ${label}`,
        `test-${alarm.id}`
      );
    }
  };

  const handleQuickTestAlarm = useCallback(async () => {
    const unlocked = await unlockAudio();
    const played = await playAlarmTone(settings.defaultTone);
    const audioOk = unlocked || played;
    setSoundReady(audioOk);

    setActiveAlert({
      alarmId: 'quick-test-alarm',
      label: 'Test Alarm',
      detail:
        notificationPermission === 'granted'
          ? 'Test sound played and browser notification dispatched.'
          : notificationPermission === 'denied'
          ? 'Test sound played. Browser notifications are currently blocked in site settings.'
          : 'Test sound played. Click Allow Alerts to also receive browser notifications.',
      triggeredAtUtc: Date.now(),
      tone: settings.defaultTone,
      soundEnabled: true,
    });

    if (notificationPermission === 'granted') {
      const sent = await dispatchLocalNotification(
        'FOREX CLOCK — Test Alarm',
        'Your alarm sound and browser notifications are working while the app is open.',
        `quick-test-${Date.now()}`
      );
      showToast(
        sent
          ? 'Test alarm sound and notification sent.'
          : 'Test alarm played in-app (browser notification unavailable).'
      );
    } else if (notificationPermission === 'default') {
      showToast(
        audioOk
          ? 'Test sound played. Click Allow Alerts to test browser notifications.'
          : 'Click Allow Alerts for notifications and tap again to allow audio.'
      );
    } else {
      showToast(
        audioOk
          ? 'Test sound played (browser notifications blocked or unsupported).'
          : 'Audio blocked by browser — tap Test Sound again.'
      );
    }
  }, [notificationPermission, settings.defaultTone, showToast]);

  const handleSnooze = (alarmId: string, minutes: number) => {
    const exists = alarmsRef.current.some((a) => a.id === alarmId);
    if (!exists) {
      setActiveAlert(null);
      showToast('Test alert dismissed.');
      return;
    }
    const until = Date.now() + minutes * 60000;
    setAlarms((prev) =>
      prev.map((a) =>
        a.id === alarmId
          ? { ...a, enabled: true, snoozedUntilUtc: until }
          : a
      )
    );
    setActiveAlert(null);
    showToast(`Snoozed for ${minutes} minutes.`);
  };

  const enabledAlarmCount = alarms.filter((a) => a.enabled).length;
  const pageTitleMap: Record<NavTab, string> = {
    overview: 'Market Overview',
    sessions: 'Market Sessions',
    timeline: 'Overlap Timeline',
    alarms: 'My Alarms',
    settings: 'Settings',
  };

  const nextAlarmInfo = useMemo(() => {
    let soonest: { alarm: AlarmItem; triggerUtc: number } | null = null;
    for (const a of alarms) {
      if (!a.enabled) continue;
      const res = resolveNextAlarmTrigger(a, settings.sessions, nowMs);
      if (res && (!soonest || res.triggerUtc < soonest.triggerUtc)) {
        soonest = { alarm: a, triggerUtc: res.triggerUtc };
      }
    }
    return soonest;
  }, [alarms, settings.sessions, nowMs]);

  return (
    <div className="min-h-screen terminal-canvas-grid text-slate-100 flex">
      {/* Desktop Clean Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[#080F1D]/95 border-r border-slate-800/80 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-800/70">
          <img
            src={`${import.meta.env.BASE_URL}icon.svg`}
            alt="FOREX CLOCK logo"
            className="w-7 h-7 rounded-lg shrink-0"
          />
          <span
            className="text-base font-bold tracking-tight text-slate-50 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            FOREX CLOCK
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-500/12 text-teal-300'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alarms' && enabledAlarmCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-teal-400">
                    {enabledAlarmCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnableSound}
              className="flex-1 min-h-[38px] px-3 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              {soundReady ? (
                <Volume2 className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              )}
              <span>{soundReady ? 'Test Sound' : 'Enable Sound'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-slate-500">Alerts</span>
            <button
              type="button"
              onClick={handleRequestNotification}
              className={`font-medium cursor-pointer hover:underline ${
                notificationPermission === 'granted'
                  ? 'text-emerald-400'
                  : notificationPermission === 'denied'
                  ? 'text-rose-400'
                  : 'text-blue-400'
              }`}
            >
              {notificationPermission === 'granted'
                ? 'Allowed'
                : notificationPermission === 'denied'
                ? 'Blocked'
                : notificationPermission === 'unsupported'
                ? 'Unsupported'
                : 'Enable'}
            </button>
          </div>
          <div className="flex">
            <PWAInstallButton compact />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Compact Sticky Header (Mobile 52px / Desktop 64px) */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 bg-[#070D17]/88 backdrop-blur-md border-b border-slate-800/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              aria-hidden="true"
              className="w-6 h-6 rounded-md shrink-0 lg:hidden"
            />
            <span
              className="lg:hidden text-sm font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              FOREX CLOCK
            </span>
            <h1 className="hidden lg:block text-lg font-semibold text-slate-100 truncate">
              {pageTitleMap[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  timeFormat: prev.timeFormat === '24h' ? '12h' : '24h',
                }))
              }
              title="Toggle 12/24-hour format"
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-mono font-medium text-slate-300 hover:text-slate-50 hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              {settings.timeFormat.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={handleEnableSound}
              title={soundReady ? 'Test alarm sound' : 'Enable alarm sound'}
              aria-label={soundReady ? 'Test alarm sound' : 'Enable alarm sound'}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-teal-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {soundReady ? (
                <Volume2 className="w-4 h-4 text-teal-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-amber-400" />
              )}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => openNewAlarmModal()}
              className="min-h-[36px] px-3 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Alarm</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-12">
          <div key={activeTab} className="animate-panel-enter space-y-6">
            {activeTab === 'overview' && (
              <>
                <CountdownBanner
                  nowMs={nowMs}
                  activeSessions={marketSummary.activeSessions}
                  activeOverlaps={marketSummary.activeOverlaps}
                  isWeekend={marketSummary.isWeekend}
                  nextEvent={marketSummary.nextEvent}
                  displayTimeZone={settings.displayTimeZone}
                  timeFormat={settings.timeFormat}
                  sessions={settings.sessions}
                  onQuickAlarm={(sessionId, overlapId, eventType) =>
                    openNewAlarmModal(
                      overlapId
                        ? { type: 'overlap_start', overlapId }
                        : {
                            type: eventType === 'close' ? 'session_close' : 'session_open',
                            sessionId: sessionId ?? 'london',
                          }
                    )
                  }
                />

                <WorldClocks
                  nowMs={nowMs}
                  timeFormat={settings.timeFormat}
                  showSeconds={settings.showSeconds}
                  displayTimeZone={settings.displayTimeZone}
                />

                <SessionCards
                  statuses={marketSummary.statuses}
                  nowMs={nowMs}
                  displayTimeZone={settings.displayTimeZone}
                  timeFormat={settings.timeFormat}
                  onSetAlarm={(sessionId, type) =>
                    openNewAlarmModal({
                      type: type === 'close' ? 'session_close' : 'session_open',
                      sessionId,
                    })
                  }
                />

                <OverlapTimeline
                  nowMs={nowMs}
                  sessions={settings.sessions}
                  displayTimeZone={settings.displayTimeZone}
                  timeFormat={settings.timeFormat}
                  onChangeDisplayTimeZone={(tz) =>
                    setSettings((prev) => ({ ...prev, displayTimeZone: tz }))
                  }
                  onSetOverlapAlarm={(overlapId, edge) =>
                    openNewAlarmModal({
                      type: edge === 'end' ? 'overlap_end' : 'overlap_start',
                      overlapId,
                    })
                  }
                  compact
                />

                {/* Compact Upcoming Alarms Summary Card */}
                <section className="surface-panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-100">My Alarms</h2>
                    {nextAlarmInfo ? (
                      <p className="mt-1 text-xs text-slate-400">
                        Next: <span className="text-slate-200 font-medium">{nextAlarmInfo.alarm.label}</span>{' '}
                        at{' '}
                        <span className="font-mono tabular-nums text-teal-300">
                          {formatTimeInZone(
                            nextAlarmInfo.triggerUtc,
                            settings.displayTimeZone,
                            settings.timeFormat
                          )}{' '}
                          {getTimeZoneAbbr(nextAlarmInfo.triggerUtc, settings.displayTimeZone)}
                        </span>{' '}
                        <span className="text-slate-500">
                          (in {formatCountdown(Math.max(0, nextAlarmInfo.triggerUtc - nowMs))})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">
                        {enabledAlarmCount === 0
                          ? 'No active alarms scheduled. Set an alert for London open or NY overlap.'
                          : `${enabledAlarmCount} active alarms`}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('alarms')}
                      className="min-h-[40px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Manage Alarms ({alarms.length})
                    </button>
                  </div>
                </section>

                <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">
                  Reference notice: Session hours reflect conventional local banking windows
                  (Sydney 08:00–17:00, Tokyo 09:00–18:00, London 08:00–17:00, New York 08:00–17:00)
                  and adjust automatically for Daylight Saving Time. Actual hours may vary by broker
                  or market holidays. FOREX CLOCK is a clock and alarm utility — not a trading or
                  brokerage platform.
                </p>
              </>
            )}

            {activeTab === 'sessions' && (
              <SessionsView
                statuses={marketSummary.statuses}
                nowMs={nowMs}
                displayTimeZone={settings.displayTimeZone}
                timeFormat={settings.timeFormat}
                onSetAlarm={(sessionId, type) =>
                  openNewAlarmModal({
                    type: type === 'close' ? 'session_close' : 'session_open',
                    sessionId,
                  })
                }
              />
            )}

            {activeTab === 'timeline' && (
              <OverlapTimeline
                nowMs={nowMs}
                sessions={settings.sessions}
                displayTimeZone={settings.displayTimeZone}
                timeFormat={settings.timeFormat}
                onChangeDisplayTimeZone={(tz) =>
                  setSettings((prev) => ({ ...prev, displayTimeZone: tz }))
                }
                onSetOverlapAlarm={(overlapId, edge) =>
                  openNewAlarmModal({
                    type: edge === 'end' ? 'overlap_end' : 'overlap_start',
                    overlapId,
                  })
                }
              />
            )}

            {activeTab === 'alarms' && (
              <AlarmManager
                alarms={alarms}
                sessions={settings.sessions}
                nowMs={nowMs}
                displayTimeZone={settings.displayTimeZone}
                timeFormat={settings.timeFormat}
                soundReady={soundReady}
                notificationPermission={notificationPermission}
                onEnableSound={handleEnableSound}
                onRequestNotification={handleRequestNotification}
                onAddAlarm={() => openNewAlarmModal()}
                onEditAlarm={(alarm) => {
                  setEditingAlarm(alarm);
                  setModalPreset(null);
                  setModalOpen(true);
                }}
                onToggleAlarm={handleToggleAlarm}
                onDeleteAlarm={handleDeleteAlarm}
                onTestAlarm={handleTestAlarm}
                onQuickTestAlarm={() => void handleQuickTestAlarm()}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPanel
                settings={settings}
                soundReady={soundReady}
                notificationPermission={notificationPermission}
                isOnline={isOnline}
                onUpdateSettings={setSettings}
                onEnableSound={handleEnableSound}
                onRequestNotification={handleRequestNotification}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (64px + safe-area) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#080F1D]/95 backdrop-blur-md border-t border-slate-800/80 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-teal-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Mode Indicator */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-40 inline-flex items-center gap-2 rounded-xl bg-amber-500/95 text-slate-950 px-3.5 py-2 text-xs font-semibold shadow-lg">
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Offline Mode · Clocks running locally</span>
        </div>
      )}

      {/* Lightweight Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 right-4 z-40 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 px-4 py-2.5 text-xs font-medium shadow-xl animate-panel-enter"
        >
          {toastMessage}
        </div>
      )}

      {/* Active Ringing Alarm Banner */}
      <ActiveAlertBanner
        alert={activeAlert}
        displayTimeZone={settings.displayTimeZone}
        timeFormat={settings.timeFormat}
        onDismiss={() => setActiveAlert(null)}
        onSnooze={handleSnooze}
      />

      {/* Add / Edit Alarm Modal */}
      <AlarmModal
        isOpen={modalOpen}
        editingAlarm={editingAlarm}
        preset={modalPreset}
        sessions={settings.sessions}
        displayTimeZone={settings.displayTimeZone}
        defaultTone={settings.defaultTone}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveAlarm}
        onSoundUnlocked={(ready) => setSoundReady(ready)}
      />
    </div>
  );
}
