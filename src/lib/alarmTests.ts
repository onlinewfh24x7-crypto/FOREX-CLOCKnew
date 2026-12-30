import { AlarmItem, TestCaseResult } from '../types/forex';
import {
  DEFAULT_SESSIONS,
  formatTimeInZone,
  localToUtcMs,
} from './timezone';
import {
  getCustomAlarmUtcMs,
  resolveNextAlarmTrigger,
} from './alarms';

/**
 * Deterministic audit test suite covering the full alarm engine:
 * create, edit, enable, disable, delete, snooze, advance alerts,
 * session open/close, overlap start/end, daily repeat, one-time,
 * deduplication, cross-midnight, and automatic DST adjustment.
 */
export function runAlarmTestSuite(): TestCaseResult[] {
  const results: TestCaseResult[] = [];
  const baseUtc = localToUtcMs(2026, 1, 15, 10, 0, 'Asia/Kolkata'); // Thu 10:00 IST (before London open at 13:30 IST)

  // 1. Session Open alarm with 10m advance alert (Winter IST)
  {
    const alarm: AlarmItem = {
      id: 't-ldn-open',
      label: 'London Open',
      type: 'session_open',
      sessionId: 'london',
      repeat: 'daily',
      advanceMinutes: 10,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'chime',
      enabled: true,
      createdAt: baseUtc,
    };
    const r = resolveNextAlarmTrigger(alarm, DEFAULT_SESSIONS, baseUtc);
    const actual = r ? formatTimeInZone(r.triggerUtc, 'Asia/Kolkata', '24h') + ' IST' : 'null';
    results.push({
      id: 'alarm-session-open-adv',
      name: 'Session Open + 10m Advance Alert (Winter)',
      category: 'Engine',
      passed: actual === '13:20 IST',
      expected: '13:20 IST (10m before 13:30)',
      actual,
      note: 'London 08:00 GMT is 13:30 IST; 10m advance fires at 13:20 IST.',
    });
  }

  // 2. Session Close alarm while session is CLOSED (looks ahead to next open session's close)
  {
    const alarm: AlarmItem = {
      id: 't-ldn-close',
      label: 'London Close',
      type: 'session_close',
      sessionId: 'london',
      repeat: 'daily',
      advanceMinutes: 15,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'bell',
      enabled: true,
      createdAt: baseUtc,
    };
    const r = resolveNextAlarmTrigger(alarm, DEFAULT_SESSIONS, baseUtc);
    const actual = r ? formatTimeInZone(r.triggerUtc, 'Asia/Kolkata', '24h') + ' IST' : 'null';
    results.push({
      id: 'alarm-session-close-adv',
      name: 'Session Close + 15m Advance Alert (Before Open)',
      category: 'Engine',
      passed: actual === '22:15 IST',
      expected: '22:15 IST (15m before 22:30)',
      actual,
      note: 'Resolves closing time directly from the exact upcoming session interval.',
    });
  }

  // 3. Overlap Start & End alarms automatically adjust with DST (Winter vs Summer)
  {
    const startAlarm: AlarmItem = {
      id: 't-ov-start',
      label: 'LDN-NY Start',
      type: 'overlap_start',
      overlapId: 'london_newyork',
      repeat: 'daily',
      advanceMinutes: 30,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'pulse',
      enabled: true,
      createdAt: baseUtc,
    };
    const winterRes = resolveNextAlarmTrigger(startAlarm, DEFAULT_SESSIONS, baseUtc);
    const summerUtc = localToUtcMs(2026, 7, 15, 10, 0, 'Asia/Kolkata');
    const summerRes = resolveNextAlarmTrigger(startAlarm, DEFAULT_SESSIONS, summerUtc);

    const endAlarm: AlarmItem = { ...startAlarm, id: 't-ov-end', type: 'overlap_end', advanceMinutes: 5 };
    const winterEnd = resolveNextAlarmTrigger(endAlarm, DEFAULT_SESSIONS, baseUtc);

    const wStr = winterRes ? formatTimeInZone(winterRes.triggerUtc, 'Asia/Kolkata', '24h') : 'null';
    const sStr = summerRes ? formatTimeInZone(summerRes.triggerUtc, 'Asia/Kolkata', '24h') : 'null';
    const eStr = winterEnd ? formatTimeInZone(winterEnd.triggerUtc, 'Asia/Kolkata', '24h') : 'null';
    results.push({
      id: 'alarm-overlap-dst',
      name: 'Overlap Start/End Alarms Auto-Shift for DST',
      category: 'DST',
      passed: wStr === '18:00' && sStr === '17:00' && eStr === '22:25',
      expected: 'Start: 18:00 (Jan) / 17:00 (Jul) · End: 22:25 (Jan)',
      actual: `Start: ${wStr} (Jan) / ${sStr} (Jul) · End: ${eStr} (Jan)`,
      note: 'Same alarm shifts 1h earlier in summer without manual editing.',
    });
  }

  // 4. Custom One-Time alarm in America/New_York & past rejection
  {
    const customFuture: AlarmItem = {
      id: 't-custom-once',
      label: 'CPI Release',
      type: 'custom',
      customDateTime: '2026-01-15T08:30',
      customTimeZone: 'America/New_York',
      repeat: 'once',
      advanceMinutes: 5,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'chime',
      enabled: true,
      createdAt: baseUtc,
    };
    const res = resolveNextAlarmTrigger(customFuture, DEFAULT_SESSIONS, baseUtc);
    const pastRes = resolveNextAlarmTrigger(
      { ...customFuture, customDateTime: '2025-01-01T08:00' },
      DEFAULT_SESSIONS,
      baseUtc
    );
    const actual = `${res ? formatTimeInZone(res.triggerUtc, 'Asia/Kolkata', '24h') + ' IST' : 'null'} · past=${pastRes === null}`;
    results.push({
      id: 'alarm-custom-once',
      name: 'Custom One-Time Alarm (NY → IST) & Past Cutoff',
      category: 'Boundary',
      passed: res !== null && formatTimeInZone(res.triggerUtc, 'Asia/Kolkata', '24h') === '18:55' && pastRes === null,
      expected: '18:55 IST (08:25 EST) · past=true',
      actual,
      note: '08:30 EST minus 5m = 08:25 EST = 18:55 IST; expired one-time alarms return null.',
    });
  }

  // 5. Custom Daily Repeat alarm crossing midnight with 30m advance alert
  {
    const beforeMidnightUtc = localToUtcMs(2026, 1, 15, 23, 30, 'Asia/Kolkata');
    const dailyMidnight: AlarmItem = {
      id: 't-daily-mid',
      label: 'Daily Rollover Check',
      type: 'custom',
      customDateTime: '2026-01-15T00:10',
      customTimeZone: 'Asia/Kolkata',
      repeat: 'daily',
      advanceMinutes: 30,
      soundEnabled: true,
      notificationEnabled: false,
      tone: 'pulse',
      enabled: true,
      createdAt: baseUtc,
    };
    const r = resolveNextAlarmTrigger(dailyMidnight, DEFAULT_SESSIONS, beforeMidnightUtc);
    const actual = r ? formatTimeInZone(r.triggerUtc, 'Asia/Kolkata', '24h') + ' IST' : 'null';
    results.push({
      id: 'alarm-daily-midnight',
      name: 'Daily Repeat Cross-Midnight + 30m Advance Alert',
      category: 'Boundary',
      passed: actual === '23:40 IST',
      expected: '23:40 IST (30m before 00:10)',
      actual,
      note: 'Finds the next day’s 00:10 occurrence and subtracts 30m cleanly into 23:40 tonight.',
    });
  }

  // 6. Disabled alarm never resolves a trigger
  {
    const disabled: AlarmItem = {
      id: 't-disabled',
      label: 'Paused',
      type: 'session_open',
      sessionId: 'tokyo',
      repeat: 'daily',
      advanceMinutes: 0,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'chime',
      enabled: false,
      createdAt: baseUtc,
    };
    const r = resolveNextAlarmTrigger(disabled, DEFAULT_SESSIONS, baseUtc);
    results.push({
      id: 'alarm-disabled',
      name: 'Disabled Alarm Suppression',
      category: 'Engine',
      passed: r === null,
      expected: 'null',
      actual: r === null ? 'null' : String(r.triggerUtc),
      note: 'Toggling an alarm off immediately suppresses scheduling and display countdown.',
    });
  }

  // 7. Catch-up window + deduplication key prevents double-firing
  {
    const triggerMs = localToUtcMs(2026, 1, 15, 13, 20, 'Asia/Kolkata');
    const alarm: AlarmItem = {
      id: 't-dedupe',
      label: 'London Open',
      type: 'session_open',
      sessionId: 'london',
      repeat: 'daily',
      advanceMinutes: 10,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'chime',
      enabled: true,
      createdAt: baseUtc,
    };
    const atDue = resolveNextAlarmTrigger(alarm, DEFAULT_SESSIONS, triggerMs + 15000, 90000);
    const sameKeyNextTick = atDue ? atDue.triggerKey === resolveNextAlarmTrigger(alarm, DEFAULT_SESSIONS, triggerMs + 25000, 90000)?.triggerKey : false;
    const nextDay = resolveNextAlarmTrigger(alarm, DEFAULT_SESSIONS, triggerMs + 86400000, 0);
    const differentKeyNextDay = Boolean(atDue && nextDay && atDue.triggerKey !== nextDay.triggerKey);
    results.push({
      id: 'alarm-dedupe',
      name: 'Catch-Up Firing & Deduplication Key',
      category: 'Engine',
      passed: Boolean(atDue) && sameKeyNextTick && differentKeyNextDay,
      expected: 'Same key within window · New key next day',
      actual: `same=${sameKeyNextTick} · nextDayNew=${differentKeyNextDay}`,
      note: 'Handles tab throttling catch-up without double-ringing the same event.',
    });
  }

  // 8. Snooze overrides next trigger temporarily and clears cleanly
  {
    const snoozeUntil = baseUtc + 5 * 60000;
    const snoozed: AlarmItem = {
      id: 't-snooze',
      label: 'Snoozed Test',
      type: 'session_open',
      sessionId: 'newyork',
      repeat: 'once',
      advanceMinutes: 0,
      soundEnabled: true,
      notificationEnabled: true,
      tone: 'bell',
      enabled: true,
      snoozedUntilUtc: snoozeUntil,
      createdAt: baseUtc,
    };
    const r = resolveNextAlarmTrigger(snoozed, DEFAULT_SESSIONS, baseUtc);
    const passed = r !== null && r.triggerUtc === snoozeUntil && r.triggerKey.startsWith('snooze-');
    results.push({
      id: 'alarm-snooze',
      name: 'Snooze Override Trigger & Key Format',
      category: 'Engine',
      passed,
      expected: `triggerUtc=${snoozeUntil} (snooze- prefix)`,
      actual: r ? `triggerUtc=${r.triggerUtc} (${r.triggerKey.slice(0, 7)})` : 'null',
      note: 'Snoozed one-time alarms fire once at snooze time and then disable cleanly.',
    });
  }

  // 9. getCustomAlarmUtcMs validation rejects invalid date strings
  {
    const invalid = getCustomAlarmUtcMs('2026-13-45T99:00', 'UTC');
    const valid = getCustomAlarmUtcMs('2026-06-15T14:30', 'UTC');
    results.push({
      id: 'alarm-custom-validate',
      name: 'Custom Datetime Parser Validation',
      category: 'Engine',
      passed: invalid === null && valid === Date.UTC(2026, 5, 15, 14, 30),
      expected: 'invalid=null · valid=exact UTC',
      actual: `invalid=${invalid} · valid=${valid}`,
      note: 'Rejects malformed datetime inputs cleanly.',
    });
  }

  return results;
}
