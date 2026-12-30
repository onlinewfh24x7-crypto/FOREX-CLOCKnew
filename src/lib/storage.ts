import { AlarmItem, AppSettings, SessionId } from '../types/forex';
import { DEFAULT_SESSIONS } from './timezone';

const SETTINGS_KEY = 'forex_clock_settings_v1';
const ALARMS_KEY = 'forex_clock_alarms_v1';

export function getDefaultSettings(): AppSettings {
  return {
    timeFormat: '24h',
    displayTimeZone: 'Asia/Kolkata',
    showSeconds: true,
    defaultTone: 'chime',
    soundUnlockedHintDismissed: false,
    sessions: {
      sydney: { ...DEFAULT_SESSIONS.sydney },
      tokyo: { ...DEFAULT_SESSIONS.tokyo },
      london: { ...DEFAULT_SESSIONS.london },
      newyork: { ...DEFAULT_SESSIONS.newyork },
    },
  };
}

export function getDefaultAlarms(): AlarmItem[] {
  return [
    {
      id: 'preset-london-open',
      label: 'London Session Open',
      type: 'session_open',
      sessionId: 'london',
      repeat: 'daily',
      advanceMinutes: 10,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'chime',
      enabled: true,
      createdAt: 1700000000000,
    },
    {
      id: 'preset-ldn-ny-overlap',
      label: 'London – New York Overlap',
      type: 'overlap_start',
      overlapId: 'london_newyork',
      repeat: 'daily',
      advanceMinutes: 15,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'bell',
      enabled: true,
      createdAt: 1700000000001,
    },
  ];
}

export function loadSettings(): AppSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const mergedSessions = { ...defaults.sessions };
    if (parsed.sessions) {
      (['sydney', 'tokyo', 'london', 'newyork'] as SessionId[]).forEach((id) => {
        if (parsed.sessions?.[id]) {
          mergedSessions[id] = {
            ...defaults.sessions[id],
            openTime: parsed.sessions[id].openTime || defaults.sessions[id].openTime,
            closeTime: parsed.sessions[id].closeTime || defaults.sessions[id].closeTime,
          };
        }
      });
    }
    return {
      timeFormat: parsed.timeFormat === '12h' ? '12h' : '24h',
      displayTimeZone: parsed.displayTimeZone || defaults.displayTimeZone,
      showSeconds: typeof parsed.showSeconds === 'boolean' ? parsed.showSeconds : true,
      defaultTone:
        parsed.defaultTone === 'pulse' || parsed.defaultTone === 'bell' ? parsed.defaultTone : 'chime',
      soundUnlockedHintDismissed: Boolean(parsed.soundUnlockedHintDismissed),
      sessions: mergedSessions,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadAlarms(): AlarmItem[] {
  try {
    const raw = localStorage.getItem(ALARMS_KEY);
    if (!raw) return getDefaultAlarms();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return getDefaultAlarms();
    return parsed;
  } catch {
    return getDefaultAlarms();
  }
}

export function saveAlarms(alarms: AlarmItem[]): void {
  try {
    localStorage.setItem(ALARMS_KEY, JSON.stringify(alarms));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
