import {
  DstTransitionEvent,
  OverlapDefinition,
  OverlapId,
  OverlapInterval,
  SessionConfig,
  SessionId,
  SessionInterval,
  SessionStatus,
  TimeFormat,
  WorldClockInfo,
} from '../types/forex';

export const DEFAULT_SESSIONS: Record<SessionId, SessionConfig> = {
  sydney: {
    id: 'sydney',
    name: 'Sydney Session',
    city: 'Sydney',
    timeZone: 'Australia/Sydney',
    openTime: '08:00',
    closeTime: '17:00',
    color: '#38BDF8',
    shortLabel: 'SYD',
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo Session',
    city: 'Tokyo',
    timeZone: 'Asia/Tokyo',
    openTime: '09:00',
    closeTime: '18:00',
    color: '#818CF8',
    shortLabel: 'TYO',
  },
  london: {
    id: 'london',
    name: 'London Session',
    city: 'London',
    timeZone: 'Europe/London',
    openTime: '08:00',
    closeTime: '17:00',
    color: '#2DD4BF',
    shortLabel: 'LDN',
  },
  newyork: {
    id: 'newyork',
    name: 'New York Session',
    city: 'New York',
    timeZone: 'America/New_York',
    openTime: '08:00',
    closeTime: '17:00',
    color: '#60A5FA',
    shortLabel: 'NYC',
  },
};

export const SESSION_ORDER: SessionId[] = ['sydney', 'tokyo', 'london', 'newyork'];

export const OVERLAP_DEFINITIONS: OverlapDefinition[] = [
  {
    id: 'sydney_tokyo',
    label: 'Sydney – Tokyo Overlap',
    sessions: ['sydney', 'tokyo'],
    description: 'Asia-Pacific liquidity window (JPY, AUD, NZD pairs).',
  },
  {
    id: 'tokyo_london',
    label: 'Tokyo – London Overlap',
    sessions: ['tokyo', 'london'],
    description: 'European desk transition as Asia wraps up.',
  },
  {
    id: 'london_newyork',
    label: 'London – New York Overlap',
    sessions: ['london', 'newyork'],
    primary: true,
    description: 'Peak global Forex reference window across Europe and North America.',
  },
];

export const DISPLAY_TIMEZONE_OPTIONS = [
  { label: 'India Standard Time (IST)', value: 'Asia/Kolkata' },
  { label: 'New York (ET)', value: 'America/New_York' },
  { label: 'London (UK)', value: 'Europe/London' },
  { label: 'Tokyo (JST)', value: 'Asia/Tokyo' },
  { label: 'Sydney (AET)', value: 'Australia/Sydney' },
  { label: 'UTC', value: 'UTC' },
];

export interface LocalDateTimeParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  weekday: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  dateKey: string; // YYYY-MM-DD
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();
const abbrFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = partsFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function getAbbrFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = abbrFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    });
    abbrFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseTimeString(time: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return { hour: 8, minute: 0 };
  const hour = Math.max(0, Math.min(23, Number(match[1])));
  const minute = Math.max(0, Math.min(59, Number(match[2])));
  return { hour, minute };
}

export function getLocalParts(utcMs: number, timeZone: string): LocalDateTimeParts {
  const fmt = getPartsFormatter(timeZone);
  const parts = fmt.formatToParts(new Date(utcMs));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = 0;

  for (const p of parts) {
    switch (p.type) {
      case 'year':
        year = Number(p.value);
        break;
      case 'month':
        month = Number(p.value);
        break;
      case 'day':
        day = Number(p.value);
        break;
      case 'hour':
        hour = Number(p.value) === 24 ? 0 : Number(p.value);
        break;
      case 'minute':
        minute = Number(p.value);
        break;
      case 'second':
        second = Number(p.value);
        break;
      case 'weekday':
        weekday = WEEKDAY_MAP[p.value] ?? 0;
        break;
    }
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/**
 * Computes exact timezone UTC offset in minutes at a given UTC instant.
 * Positive means ahead of UTC (e.g., Asia/Kolkata => +330).
 * Negative means behind UTC (e.g., America/New_York EST => -300).
 */
export function getTimeZoneOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = getLocalParts(utcMs, timeZone);
  const localAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  // Round to nearest minute to avoid sub-second rounding drift
  return Math.round((localAsUtc - utcMs) / 60000);
}

export function formatUtcOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0 ? `UTC${sign}${hrs}` : `UTC${sign}${hrs}:${pad2(mins)}`;
}

export function getTimeZoneAbbr(utcMs: number, timeZone: string): string {
  // Explicitly provide familiar standard abbreviations where Intl prints GMT+5:30 in some Chromium locales
  if (timeZone === 'Asia/Kolkata') return 'IST';
  if (timeZone === 'Asia/Tokyo') return 'JST';
  if (timeZone === 'UTC') return 'UTC';

  try {
    const parts = getAbbrFormatter(timeZone).formatToParts(new Date(utcMs));
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart && !/^GMT[+-]/.test(tzPart)) {
      return tzPart;
    }
  } catch {
    // Fallback below
  }

  const offset = getTimeZoneOffsetMinutes(utcMs, timeZone);
  if (timeZone === 'America/New_York') {
    return offset === -240 ? 'EDT' : 'EST';
  }
  if (timeZone === 'Europe/London') {
    return offset === 60 ? 'BST' : 'GMT';
  }
  if (timeZone === 'Australia/Sydney') {
    return offset === 660 ? 'AEDT' : 'AEST';
  }
  return formatUtcOffsetLabel(offset);
}

export function isTimeZoneInDst(utcMs: number, timeZone: string): boolean {
  const year = getLocalParts(utcMs, timeZone).year;
  const janOffset = getTimeZoneOffsetMinutes(Date.UTC(year, 0, 15, 12, 0), timeZone);
  const julOffset = getTimeZoneOffsetMinutes(Date.UTC(year, 6, 15, 12, 0), timeZone);
  if (janOffset === julOffset) return false;
  const currentOffset = getTimeZoneOffsetMinutes(utcMs, timeZone);
  const standardOffset = Math.min(janOffset, julOffset);
  return currentOffset > standardOffset;
}

/**
 * Converts a wall-clock local date/time in an IANA timezone into exact UTC epoch ms.
 * Handles DST transitions deterministically with zero oscillation:
 * - Normal wall-clock time: exact single matching UTC instant.
 * - Ambiguous fall-back time (occurs twice): returns the earlier (first) occurrence.
 * - Non-existent spring-forward gap time (skipped hour): advances cleanly using the pre-transition offset.
 */
export function localToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
  second = 0
): number {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);

  // Sample offsets around the target to discover any nearby DST transition cleanly
  const offsetSet = new Set<number>([
    getTimeZoneOffsetMinutes(targetAsUtc - 18 * 3600000, timeZone),
    getTimeZoneOffsetMinutes(targetAsUtc, timeZone),
    getTimeZoneOffsetMinutes(targetAsUtc + 18 * 3600000, timeZone),
  ]);

  const matching: number[] = [];
  for (const offMin of offsetSet) {
    const candidate = targetAsUtc - offMin * 60000;
    const p = getLocalParts(candidate, timeZone);
    if (
      p.year === year &&
      p.month === month &&
      p.day === day &&
      p.hour === hour &&
      p.minute === minute &&
      p.second === second
    ) {
      matching.push(candidate);
    }
  }

  if (matching.length > 0) {
    // Deterministic earliest instant (first occurrence during fall-back repeat hour)
    matching.sort((a, b) => a - b);
    return matching[0];
  }

  // Non-existent wall-clock time inside a spring-forward gap:
  // Use the pre-transition (smaller) offset so e.g. NY 02:30 Mar 8 resolves forward to 03:30 EDT.
  const preOffset = Math.min(...offsetSet);
  return targetAsUtc - preOffset * 60000;
}

export function addDaysToYmd(
  year: number,
  month: number,
  day: number,
  deltaDays: number
): { year: number; month: number; day: number; weekday: number; dateKey: string } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays, 12, 0, 0));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const da = d.getUTCDate();
  return {
    year: y,
    month: m,
    day: da,
    weekday: d.getUTCDay(),
    dateKey: `${y}-${pad2(m)}-${pad2(da)}`,
  };
}

export function isWeekday(weekday: number): boolean {
  return weekday >= 1 && weekday <= 5;
}

/**
 * Builds the exact UTC interval for a single local opening calendar date.
 * Handles both regular daytime sessions (e.g. 08:00-17:00) and custom midnight-crossing sessions (e.g. 22:00-06:00).
 */
export function getSessionIntervalForLocalDate(
  config: SessionConfig,
  year: number,
  month: number,
  day: number
): SessionInterval | null {
  const dInfo = addDaysToYmd(year, month, day, 0);
  if (!isWeekday(dInfo.weekday)) return null;

  const open = parseTimeString(config.openTime);
  const close = parseTimeString(config.closeTime);
  const openMins = open.hour * 60 + open.minute;
  const closeMins = close.hour * 60 + close.minute;

  const startUtc = localToUtcMs(
    dInfo.year,
    dInfo.month,
    dInfo.day,
    open.hour,
    open.minute,
    config.timeZone
  );

  let closeDay = dInfo;
  if (closeMins <= openMins) {
    // Overnight session crosses local midnight
    closeDay = addDaysToYmd(dInfo.year, dInfo.month, dInfo.day, 1);
  }

  const endUtc = localToUtcMs(
    closeDay.year,
    closeDay.month,
    closeDay.day,
    close.hour,
    close.minute,
    config.timeZone
  );

  return {
    sessionId: config.id,
    startUtc,
    endUtc,
    localDateKey: dInfo.dateKey,
  };
}

export function formatTimeInZone(
  utcMs: number,
  timeZone: string,
  timeFormat: TimeFormat,
  includeSeconds = false
): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: timeFormat === '12h',
    hour: timeFormat === '24h' ? '2-digit' : 'numeric',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
  }).formatToParts(new Date(utcMs));

  let hour = '';
  let minute = '';
  let second = '';
  let dayPeriod = '';

  for (const p of parts) {
    if (p.type === 'hour') hour = p.value === '24' ? '00' : p.value;
    if (p.type === 'minute') minute = p.value;
    if (p.type === 'second') second = p.value;
    if (p.type === 'dayPeriod') dayPeriod = p.value.toUpperCase();
  }

  const base = includeSeconds ? `${hour}:${minute}:${second}` : `${hour}:${minute}`;
  return timeFormat === '12h' && dayPeriod ? `${base} ${dayPeriod}` : base;
}

export function formatDateInZone(utcMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(utcMs));
}

export function formatShortDateInZone(utcMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(utcMs));
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (days > 0) {
    return `${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;
  }
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatDurationCompact(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function getWorldClockInfo(
  id: string,
  label: string,
  city: string,
  timeZone: string,
  utcMs: number,
  timeFormat: TimeFormat,
  primary = false
): WorldClockInfo {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: timeFormat === '12h',
    hour: timeFormat === '24h' ? '2-digit' : 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));

  let hour = '';
  let minute = '';
  let second = '';
  let period = '';

  for (const p of parts) {
    if (p.type === 'hour') hour = p.value === '24' ? '00' : p.value;
    if (p.type === 'minute') minute = p.value;
    if (p.type === 'second') second = p.value;
    if (p.type === 'dayPeriod') period = p.value.toUpperCase();
  }

  const weekdayFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
  }).format(new Date(utcMs));

  const dateFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(utcMs));

  const offsetMinutes = getTimeZoneOffsetMinutes(utcMs, timeZone);

  return {
    id,
    label,
    city,
    timeZone,
    timeFormatted: `${hour}:${minute}`,
    secondsFormatted: second,
    periodFormatted: timeFormat === '12h' ? period : '',
    dateFormatted,
    weekdayFormatted,
    tzAbbr: getTimeZoneAbbr(utcMs, timeZone),
    utcOffsetLabel: formatUtcOffsetLabel(offsetMinutes),
    isDst: isTimeZoneInDst(utcMs, timeZone),
    offsetMinutes,
    primary,
  };
}

export function getSessionStatus(
  config: SessionConfig,
  utcMs: number,
  timeFormat: TimeFormat
): SessionStatus {
  const local = getLocalParts(utcMs, config.timeZone);
  let currentInterval: SessionInterval | null = null;
  let nextInterval: SessionInterval | null = null;

  // Check yesterday, today, and tomorrow in the session's local timezone
  for (let delta = -1; delta <= 1; delta++) {
    const d = addDaysToYmd(local.year, local.month, local.day, delta);
    const interval = getSessionIntervalForLocalDate(config, d.year, d.month, d.day);
    if (!interval) continue;
    if (utcMs >= interval.startUtc && utcMs < interval.endUtc) {
      currentInterval = interval;
      break;
    }
  }

  // Scan forward up to 7 days to find the exact next opening interval (with DST-accurate open AND close)
  for (let delta = -1; delta <= 7; delta++) {
    const d = addDaysToYmd(local.year, local.month, local.day, delta);
    const interval = getSessionIntervalForLocalDate(config, d.year, d.month, d.day);
    if (!interval) continue;
    if (interval.startUtc > utcMs) {
      if (nextInterval === null || interval.startUtc < nextInterval.startUtc) {
        nextInterval = interval;
      }
    }
  }

  const fallbackInterval: SessionInterval = nextInterval ??
    currentInterval ?? {
      sessionId: config.id,
      startUtc: utcMs + 86400000,
      endUtc: utcMs + 86400000 + 9 * 3600000,
      localDateKey: local.dateKey,
    };

  const todayInterval = getSessionIntervalForLocalDate(config, local.year, local.month, local.day);
  const progressPercent = currentInterval
    ? Math.max(
        0,
        Math.min(
          100,
          ((utcMs - currentInterval.startUtc) / (currentInterval.endUtc - currentInterval.startUtc)) *
            100
        )
      )
    : 0;

  const offsetMinutes = getTimeZoneOffsetMinutes(utcMs, config.timeZone);

  return {
    config,
    isOpen: currentInterval !== null,
    currentInterval,
    nextInterval: fallbackInterval,
    nextOpenUtc: fallbackInterval.startUtc,
    nextCloseUtc: currentInterval ? currentInterval.endUtc : null,
    progressPercent,
    localTimeFormatted: formatTimeInZone(utcMs, config.timeZone, timeFormat, false),
    localDateFormatted: formatShortDateInZone(utcMs, config.timeZone),
    tzAbbr: getTimeZoneAbbr(utcMs, config.timeZone),
    utcOffsetLabel: formatUtcOffsetLabel(offsetMinutes),
    isDst: isTimeZoneInDst(utcMs, config.timeZone),
    todayOpenUtc: todayInterval ? todayInterval.startUtc : null,
    todayCloseUtc: todayInterval ? todayInterval.endUtc : null,
    localDayName: new Intl.DateTimeFormat('en-US', {
      timeZone: config.timeZone,
      weekday: 'short',
    }).format(new Date(utcMs)),
  };
}

/**
 * Returns all real UTC session intervals intersecting [windowStartUtc, windowEndUtc].
 */
export function getSessionIntervalsInWindow(
  sessions: Record<SessionId, SessionConfig>,
  windowStartUtc: number,
  windowEndUtc: number
): SessionInterval[] {
  const results: SessionInterval[] = [];

  for (const id of SESSION_ORDER) {
    const config = sessions[id];
    const startLocal = getLocalParts(windowStartUtc, config.timeZone);
    const seen = new Set<string>();

    // Walk safely from 1 day before startLocal through 2 days past windowEndUtc (handles year boundaries & 25h DST days)
    const spanDays = Math.max(
      3,
      Math.ceil((windowEndUtc - windowStartUtc) / 86400000) + 2
    );

    for (let delta = -1; delta <= spanDays; delta++) {
      const d = addDaysToYmd(startLocal.year, startLocal.month, startLocal.day, delta);
      if (seen.has(d.dateKey)) continue;
      seen.add(d.dateKey);

      const interval = getSessionIntervalForLocalDate(config, d.year, d.month, d.day);
      if (!interval) continue;
      if (interval.endUtc > windowStartUtc && interval.startUtc < windowEndUtc) {
        results.push(interval);
      }
      if (delta > 2 && interval.startUtc > windowEndUtc + 86400000 * 2) {
        break;
      }
    }
  }

  return results.sort((a, b) => a.startUtc - b.startUtc);
}

/**
 * Computes exact pairwise overlap intervals from real UTC session intervals.
 */
export function computeOverlapsFromIntervals(
  intervals: SessionInterval[]
): OverlapInterval[] {
  const overlaps: OverlapInterval[] = [];

  for (const def of OVERLAP_DEFINITIONS) {
    const [aId, bId] = def.sessions;
    const aList = intervals.filter((i) => i.sessionId === aId);
    const bList = intervals.filter((i) => i.sessionId === bId);

    for (const a of aList) {
      for (const b of bList) {
        const startUtc = Math.max(a.startUtc, b.startUtc);
        const endUtc = Math.min(a.endUtc, b.endUtc);
        if (endUtc > startUtc) {
          overlaps.push({
            id: def.id,
            label: def.label,
            sessions: def.sessions,
            primary: Boolean(def.primary),
            startUtc,
            endUtc,
            durationMinutes: Math.round((endUtc - startUtc) / 60000),
          });
        }
      }
    }
  }

  return overlaps.sort((a, b) => a.startUtc - b.startUtc);
}

export function getDayWindowInTimeZone(
  referenceUtcMs: number,
  displayTimeZone: string
): { windowStartUtc: number; windowEndUtc: number; dateKey: string; label: string } {
  const local = getLocalParts(referenceUtcMs, displayTimeZone);
  const windowStartUtc = localToUtcMs(
    local.year,
    local.month,
    local.day,
    0,
    0,
    displayTimeZone
  );
  const nextDay = addDaysToYmd(local.year, local.month, local.day, 1);
  const windowEndUtc = localToUtcMs(
    nextDay.year,
    nextDay.month,
    nextDay.day,
    0,
    0,
    displayTimeZone
  );
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: displayTimeZone,
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(windowStartUtc + 3600000 * 12));

  return { windowStartUtc, windowEndUtc, dateKey: local.dateKey, label };
}

export function getNextOverlapEvent(
  sessions: Record<SessionId, SessionConfig>,
  overlapId: OverlapId,
  utcMs: number
): { isActive: boolean; current: OverlapInterval | null; nextStartUtc: number | null; nextEndUtc: number | null } {
  const intervals = getSessionIntervalsInWindow(
    sessions,
    utcMs - 86400000,
    utcMs + 86400000 * 8
  );
  const overlaps = computeOverlapsFromIntervals(intervals).filter((o) => o.id === overlapId);

  const current = overlaps.find((o) => utcMs >= o.startUtc && utcMs < o.endUtc) ?? null;
  const upcomingStart = overlaps.find((o) => o.startUtc > utcMs) ?? null;
  const upcomingEnd = current ? current : overlaps.find((o) => o.endUtc > utcMs) ?? null;

  return {
    isActive: current !== null,
    current,
    nextStartUtc: upcomingStart?.startUtc ?? null,
    nextEndUtc: upcomingEnd?.endUtc ?? null,
  };
}

export interface NextMarketEvent {
  type: 'open' | 'close' | 'overlap_start' | 'overlap_end';
  title: string;
  sessionId?: SessionId;
  overlapId?: OverlapId;
  targetUtc: number;
  isWeekend: boolean;
}

export function getMarketSummary(
  sessions: Record<SessionId, SessionConfig>,
  utcMs: number,
  timeFormat: TimeFormat
): {
  statuses: SessionStatus[];
  activeSessions: SessionStatus[];
  activeOverlaps: OverlapInterval[];
  isWeekend: boolean;
  nextEvent: NextMarketEvent;
  nextOpenSession: SessionStatus;
} {
  const statuses = SESSION_ORDER.map((id) => getSessionStatus(sessions[id], utcMs, timeFormat));
  const activeSessions = statuses.filter((s) => s.isOpen);

  const windowIntervals = getSessionIntervalsInWindow(
    sessions,
    utcMs - 86400000,
    utcMs + 86400000 * 2
  );
  const allOverlaps = computeOverlapsFromIntervals(windowIntervals);
  const activeOverlaps = allOverlaps.filter((o) => utcMs >= o.startUtc && utcMs < o.endUtc);

  // Market is on weekend when no session is open AND the nearest upcoming open is > 6 hours away on a weekend day
  const sortedByNextOpen = [...statuses].sort((a, b) => a.nextOpenUtc - b.nextOpenUtc);
  const nextOpenSession = sortedByNextOpen[0];
  const utcDay = new Date(utcMs).getUTCDay();
  const isWeekend =
    activeSessions.length === 0 &&
    (utcDay === 6 ||
      utcDay === 0 ||
      (utcDay === 5 && new Date(utcMs).getUTCHours() >= 20) ||
      nextOpenSession.nextOpenUtc - utcMs > 6 * 3600000);

  let nextEvent: NextMarketEvent;

  if (nextOpenSession && activeSessions.length === 0) {
    nextEvent = {
      type: 'open',
      title: `${nextOpenSession.config.city} Opens`,
      sessionId: nextOpenSession.config.id,
      targetUtc: nextOpenSession.nextOpenUtc,
      isWeekend,
    };
  } else {
    // Pick the soonest upcoming open or close among all sessions
    const candidates: NextMarketEvent[] = [];
    for (const st of statuses) {
      if (st.isOpen && st.nextCloseUtc) {
        candidates.push({
          type: 'close',
          title: `${st.config.city} Closes`,
          sessionId: st.config.id,
          targetUtc: st.nextCloseUtc,
          isWeekend: false,
        });
      } else {
        candidates.push({
          type: 'open',
          title: `${st.config.city} Opens`,
          sessionId: st.config.id,
          targetUtc: st.nextOpenUtc,
          isWeekend: false,
        });
      }
    }
    candidates.sort((a, b) => a.targetUtc - b.targetUtc);
    nextEvent = candidates[0];
  }

  return {
    statuses,
    activeSessions,
    activeOverlaps,
    isWeekend,
    nextEvent,
    nextOpenSession,
  };
}

/**
 * Generates clean browser timezone fallback if needed.
 */
export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getDayBoundariesForOverlapDate(
  year: number,
  month: number,
  day: number,
  displayTimeZone: string
): { windowStartUtc: number; windowEndUtc: number } {
  const windowStartUtc = localToUtcMs(year, month, day, 0, 0, displayTimeZone);
  const next = addDaysToYmd(year, month, day, 1);
  const windowEndUtc = localToUtcMs(next.year, next.month, next.day, 0, 0, displayTimeZone);
  return { windowStartUtc, windowEndUtc };
}

/**
 * Dynamically scans IANA timezone offsets (no hardcoded transition dates!)
 * to find upcoming DST clock changes for Sydney, Tokyo, London, and New York.
 */
export function getUpcomingDstTransitions(
  sessions: Record<SessionId, SessionConfig>,
  fromUtcMs: number,
  daysAhead = 370
): DstTransitionEvent[] {
  const events: DstTransitionEvent[] = [];
  const stepMs = 12 * 3600000; // 12-hour steps never miss a DST change
  const endUtcMs = fromUtcMs + daysAhead * 86400000;

  for (const id of SESSION_ORDER) {
    const cfg = sessions[id];
    let prevT = fromUtcMs;
    let prevOff = getTimeZoneOffsetMinutes(prevT, cfg.timeZone);

    for (let t = fromUtcMs + stepMs; t <= endUtcMs; t += stepMs) {
      const currOff = getTimeZoneOffsetMinutes(t, cfg.timeZone);
      if (currOff !== prevOff) {
        // Binary search to exact transition minute
        let lo = prevT;
        let hi = t;
        while (hi - lo > 60000) {
          const mid = Math.floor((lo + hi) / 2);
          if (getTimeZoneOffsetMinutes(mid, cfg.timeZone) === prevOff) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        const deltaMinutes = currOff - prevOff;
        events.push({
          sessionId: id,
          city: cfg.city,
          timeZone: cfg.timeZone,
          transitionUtc: hi,
          direction: deltaMinutes > 0 ? 'spring_forward' : 'fall_back',
          oldOffsetMinutes: prevOff,
          newOffsetMinutes: currOff,
          oldAbbr: getTimeZoneAbbr(hi - 60000, cfg.timeZone),
          newAbbr: getTimeZoneAbbr(hi, cfg.timeZone),
          deltaMinutes,
        });
      }
      prevT = t;
      prevOff = currOff;
    }
  }

  return events.sort((a, b) => a.transitionUtc - b.transitionUtc);
}

export interface DateDstRegimeEntry {
  sessionId: SessionId;
  city: string;
  tzAbbr: string;
  utcOffsetLabel: string;
  offsetMinutes: number;
  isDst: boolean;
}

/**
 * Returns the exact DST offset regime for all 4 sessions at a given UTC reference instant.
 * Also flags whether the US & UK are temporarily in an asymmetric DST mismatch week.
 */
export function getDstRegimeAtInstant(
  sessions: Record<SessionId, SessionConfig>,
  utcMs: number
): {
  entries: DateDstRegimeEntry[];
  usUkMismatch: boolean;
  usUkDiffHours: number;
  auInDst: boolean;
  ukInDst: boolean;
  usInDst: boolean;
  summary: string;
} {
  const entries: DateDstRegimeEntry[] = SESSION_ORDER.map((id) => {
    const cfg = sessions[id];
    const offsetMinutes = getTimeZoneOffsetMinutes(utcMs, cfg.timeZone);
    return {
      sessionId: id,
      city: cfg.city,
      tzAbbr: getTimeZoneAbbr(utcMs, cfg.timeZone),
      utcOffsetLabel: formatUtcOffsetLabel(offsetMinutes),
      offsetMinutes,
      isDst: isTimeZoneInDst(utcMs, cfg.timeZone),
    };
  });

  const au = entries.find((e) => e.sessionId === 'sydney')!;
  const uk = entries.find((e) => e.sessionId === 'london')!;
  const us = entries.find((e) => e.sessionId === 'newyork')!;
  const usUkDiffHours = (uk.offsetMinutes - us.offsetMinutes) / 60;
  const usUkMismatch = uk.isDst !== us.isDst;

  let summary: string;
  if (usUkMismatch) {
    summary = us.isDst
      ? 'Divergent DST week: US has sprung forward while UK is still on GMT (London–NY overlap widens to 5h).'
      : 'Divergent DST week: UK has fallen back while US is still on EDT (London–NY overlap widens to 5h).';
  } else if (uk.isDst && us.isDst) {
    summary = au.isDst
      ? 'Transitional DST week: Northern & Southern hemispheres are both on summer time.'
      : 'Standard Northern summer / Southern winter alignment (London–NY overlap is 4h).';
  } else {
    summary = au.isDst
      ? 'Standard Northern winter / Southern summer alignment (London–NY overlap is 4h).'
      : 'Transitional week: both US/UK and Australia are currently on standard time.';
  }

  return {
    entries,
    usUkMismatch,
    usUkDiffHours,
    auInDst: au.isDst,
    ukInDst: uk.isDst,
    usInDst: us.isDst,
    summary,
  };
}
