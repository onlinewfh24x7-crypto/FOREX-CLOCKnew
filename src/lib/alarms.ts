import { AlarmItem, OverlapId, SessionConfig, SessionId } from '../types/forex';
import {
  OVERLAP_DEFINITIONS,
  getLocalParts,
  getNextOverlapEvent,
  getSessionStatus,
  localToUtcMs,
} from './timezone';

export interface ResolvedAlarmTrigger {
  baseEventUtc: number; // Exact open/close/overlap/custom time
  triggerUtc: number; // baseEventUtc - advanceMinutes * 60000
  triggerKey: string; // Deduplication key so it never double-fires
  eventLabel: string;
}

export function parseCustomDateTime(dt: string): { year: number; month: number; day: number; hour: number; minute: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dt.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  return { year, month, day, hour, minute };
}

export function getDefaultCustomDateTimeInZone(timeZone: string, offsetMs = 3600000): string {
  const p = getLocalParts(Date.now() + offsetMs, timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export function getCustomAlarmUtcMs(customDateTime: string, customTimeZone: string): number | null {
  const parsed = parseCustomDateTime(customDateTime);
  if (!parsed) return null;
  return localToUtcMs(
    parsed.year,
    parsed.month,
    parsed.day,
    parsed.hour,
    parsed.minute,
    customTimeZone
  );
}

export function getAlarmSummaryLabel(
  alarm: AlarmItem,
  sessions: Record<SessionId, SessionConfig>
): string {
  switch (alarm.type) {
    case 'session_open': {
      const s = alarm.sessionId ? sessions[alarm.sessionId] : sessions.london;
      return `${s.city} Open`;
    }
    case 'session_close': {
      const s = alarm.sessionId ? sessions[alarm.sessionId] : sessions.london;
      return `${s.city} Close`;
    }
    case 'overlap_start': {
      const def = OVERLAP_DEFINITIONS.find((d) => d.id === alarm.overlapId);
      return def ? `${def.label} Start` : 'Overlap Start';
    }
    case 'overlap_end': {
      const def = OVERLAP_DEFINITIONS.find((d) => d.id === alarm.overlapId);
      return def ? `${def.label} End` : 'Overlap End';
    }
    case 'custom':
    default:
      return alarm.label || 'Custom Alarm';
  }
}

/**
 * Resolves the next trigger timestamp (in UTC ms) for an alarm given `nowMs`.
 * Automatically adjusts to DST shifts for session and overlap alarms.
 */
export function resolveNextAlarmTrigger(
  alarm: AlarmItem,
  sessions: Record<SessionId, SessionConfig>,
  nowMs: number,
  allowRecentWindowMs = 0
): ResolvedAlarmTrigger | null {
  if (!alarm.enabled) return null;

  // Handle active snooze
  if (alarm.snoozedUntilUtc && alarm.snoozedUntilUtc > nowMs - allowRecentWindowMs) {
    return {
      baseEventUtc: alarm.snoozedUntilUtc,
      triggerUtc: alarm.snoozedUntilUtc,
      triggerKey: `snooze-${alarm.id}-${alarm.snoozedUntilUtc}`,
      eventLabel: `${alarm.label} (Snoozed)`,
    };
  }

  const advanceMs = alarm.advanceMinutes * 60000;
  const searchBaseMs = nowMs - allowRecentWindowMs;

  if (alarm.type === 'session_open' || alarm.type === 'session_close') {
    const sid: SessionId = alarm.sessionId ?? 'london';
    const config = sessions[sid];
    if (!config) return null;

    // Look ahead from searchBaseMs + advanceMs so if an advance alert is due right now, we catch the upcoming base event
    const probeMs = searchBaseMs + advanceMs;
    const status = getSessionStatus(config, probeMs, '24h');
    const baseEventUtc =
      alarm.type === 'session_open'
        ? status.nextInterval.startUtc
        : status.nextCloseUtc ?? status.nextInterval.endUtc;

    if (!baseEventUtc) return null;

    const triggerUtc = baseEventUtc - advanceMs;
    return {
      baseEventUtc,
      triggerUtc,
      triggerKey: `${alarm.id}-${alarm.type}-${sid}-${baseEventUtc}-${alarm.advanceMinutes}`,
      eventLabel: `${config.city} ${alarm.type === 'session_open' ? 'Open' : 'Close'}`,
    };
  }

  if (alarm.type === 'overlap_start' || alarm.type === 'overlap_end') {
    const oid: OverlapId = alarm.overlapId ?? 'london_newyork';
    const def = OVERLAP_DEFINITIONS.find((d) => d.id === oid) ?? OVERLAP_DEFINITIONS[2];
    const probeMs = searchBaseMs + advanceMs;
    const nextOv = getNextOverlapEvent(sessions, oid, probeMs);
    const baseEventUtc =
      alarm.type === 'overlap_start' ? nextOv.nextStartUtc : nextOv.nextEndUtc;

    if (!baseEventUtc) return null;
    const triggerUtc = baseEventUtc - advanceMs;
    return {
      baseEventUtc,
      triggerUtc,
      triggerKey: `${alarm.id}-${alarm.type}-${oid}-${baseEventUtc}-${alarm.advanceMinutes}`,
      eventLabel: `${def.label} ${alarm.type === 'overlap_start' ? 'Start' : 'End'}`,
    };
  }

  // Custom date/time alarm
  if (alarm.type === 'custom' && alarm.customDateTime) {
    const parsed = parseCustomDateTime(alarm.customDateTime);
    if (!parsed) return null;
    const tz = alarm.customTimeZone || 'Asia/Kolkata';

    if (alarm.repeat === 'once') {
      const baseEventUtc = localToUtcMs(
        parsed.year,
        parsed.month,
        parsed.day,
        parsed.hour,
        parsed.minute,
        tz
      );
      const triggerUtc = baseEventUtc - advanceMs;
      if (triggerUtc < searchBaseMs - 1000) return null;
      return {
        baseEventUtc,
        triggerUtc,
        triggerKey: `${alarm.id}-custom-${baseEventUtc}-${alarm.advanceMinutes}`,
        eventLabel: alarm.label || 'Custom Alarm',
      };
    } else {
      // Daily repeat at the configured wall-clock hour/minute in customTimeZone
      const nowParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
        .format(new Date(searchBaseMs))
        .split('-')
        .map(Number);

      for (let d = 0; d <= 2; d++) {
        const dt = new Date(Date.UTC(nowParts[0], nowParts[1] - 1, nowParts[2] + d, 12, 0));
        const baseEventUtc = localToUtcMs(
          dt.getUTCFullYear(),
          dt.getUTCMonth() + 1,
          dt.getUTCDate(),
          parsed.hour,
          parsed.minute,
          tz
        );
        const triggerUtc = baseEventUtc - advanceMs;
        if (triggerUtc >= searchBaseMs - 1000) {
          return {
            baseEventUtc,
            triggerUtc,
            triggerKey: `${alarm.id}-daily-${baseEventUtc}-${alarm.advanceMinutes}`,
            eventLabel: alarm.label || 'Custom Daily Alarm',
          };
        }
      }
    }
  }

  return null;
}

export function suggestAlarmLabel(
  type: AlarmItem['type'],
  sessions: Record<SessionId, SessionConfig>,
  sessionId?: SessionId,
  overlapId?: OverlapId
): string {
  if (type === 'session_open') {
    const city = sessions[sessionId ?? 'london'].city;
    return `${city} Session Open`;
  }
  if (type === 'session_close') {
    const city = sessions[sessionId ?? 'london'].city;
    return `${city} Session Close`;
  }
  if (type === 'overlap_start') {
    const def = OVERLAP_DEFINITIONS.find((o) => o.id === (overlapId ?? 'london_newyork'));
    return `${def?.label ?? 'Overlap'} Starts`;
  }
  if (type === 'overlap_end') {
    const def = OVERLAP_DEFINITIONS.find((o) => o.id === (overlapId ?? 'london_newyork'));
    return `${def?.label ?? 'Overlap'} Ends`;
  }
  return 'Custom Market Reminder';
}
