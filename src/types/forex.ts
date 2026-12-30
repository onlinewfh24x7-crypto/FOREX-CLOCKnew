export type SessionId = 'sydney' | 'tokyo' | 'london' | 'newyork';

export type OverlapId = 'sydney_tokyo' | 'tokyo_london' | 'london_newyork';

export type TimeFormat = '24h' | '12h';

export type AlarmTriggerType =
  | 'session_open'
  | 'session_close'
  | 'overlap_start'
  | 'overlap_end'
  | 'custom';

export type AlarmRepeat = 'once' | 'daily';

export type AlarmTone = 'chime' | 'pulse' | 'bell';

export type NavTab = 'overview' | 'sessions' | 'timeline' | 'alarms' | 'settings';

export interface SessionConfig {
  id: SessionId;
  name: string;
  city: string;
  timeZone: string;
  openTime: string; // "HH:MM" in local timezone
  closeTime: string; // "HH:MM" in local timezone
  color: string; // Hex accent color for charts/bars
  shortLabel: string;
}

export interface OverlapDefinition {
  id: OverlapId;
  label: string;
  sessions: [SessionId, SessionId];
  primary?: boolean;
  description: string;
}

export interface SessionInterval {
  sessionId: SessionId;
  startUtc: number;
  endUtc: number;
  localDateKey: string; // YYYY-MM-DD of opening date in session's local timezone
}

export interface OverlapInterval {
  id: OverlapId;
  label: string;
  sessions: [SessionId, SessionId];
  primary: boolean;
  startUtc: number;
  endUtc: number;
  durationMinutes: number;
}

export interface SessionStatus {
  config: SessionConfig;
  isOpen: boolean;
  currentInterval: SessionInterval | null;
  nextInterval: SessionInterval; // Exact upcoming (or next calendar weekday) interval with real DST-aware startUtc & endUtc
  nextOpenUtc: number;
  nextCloseUtc: number | null;
  progressPercent: number; // 0..100 when open, 0 when closed
  localTimeFormatted: string;
  localDateFormatted: string;
  tzAbbr: string;
  utcOffsetLabel: string;
  isDst: boolean;
  todayOpenUtc: number | null; // null on weekend local date
  todayCloseUtc: number | null;
  localDayName: string;
}

export interface DstTransitionEvent {
  sessionId: SessionId;
  city: string;
  timeZone: string;
  transitionUtc: number;
  direction: 'spring_forward' | 'fall_back';
  oldOffsetMinutes: number;
  newOffsetMinutes: number;
  oldAbbr: string;
  newAbbr: string;
  deltaMinutes: number; // +60 for spring forward, -60 for fall back
}

export interface WorldClockInfo {
  id: string;
  label: string;
  city: string;
  timeZone: string;
  timeFormatted: string;
  secondsFormatted: string;
  periodFormatted: string; // AM/PM in 12h mode, empty in 24h mode
  dateFormatted: string;
  weekdayFormatted: string;
  tzAbbr: string;
  utcOffsetLabel: string;
  isDst: boolean;
  offsetMinutes: number;
  primary?: boolean;
}

export interface AlarmItem {
  id: string;
  label: string;
  type: AlarmTriggerType;
  sessionId?: SessionId;
  overlapId?: OverlapId;
  customDateTime?: string; // "YYYY-MM-DDTHH:MM"
  customTimeZone?: string;
  repeat: AlarmRepeat;
  advanceMinutes: 0 | 5 | 10 | 15 | 30;
  soundEnabled: boolean;
  notificationEnabled: boolean;
  tone: AlarmTone;
  enabled: boolean;
  createdAt: number;
  lastTriggeredKey?: string;
  snoozedUntilUtc?: number;
}

export interface AppSettings {
  timeFormat: TimeFormat;
  displayTimeZone: string; // Reference TZ for timeline & converted schedule
  showSeconds: boolean;
  defaultTone: AlarmTone;
  soundUnlockedHintDismissed: boolean;
  sessions: Record<SessionId, SessionConfig>;
}

export interface ActiveAlert {
  alarmId: string;
  label: string;
  detail: string;
  triggeredAtUtc: number;
  tone: AlarmTone;
  soundEnabled: boolean;
}

export interface TestCaseResult {
  id: string;
  name: string;
  category: 'DST' | 'Weekend' | 'Boundary' | 'Overlap' | 'Countdown' | 'Engine';
  passed: boolean;
  expected: string;
  actual: string;
  note: string;
}
