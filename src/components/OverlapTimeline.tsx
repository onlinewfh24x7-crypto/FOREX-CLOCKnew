import React, { useMemo, useState } from 'react';
import { ArrowRight, BellPlus, Calendar, Layers } from 'lucide-react';
import {
  OverlapId,
  SessionConfig,
  SessionId,
  TimeFormat,
} from '../types/forex';
import {
  DISPLAY_TIMEZONE_OPTIONS,
  SESSION_ORDER,
  addDaysToYmd,
  computeOverlapsFromIntervals,
  formatDurationCompact,
  formatShortDateInZone,
  formatTimeInZone,
  getDayBoundariesForOverlapDate,
  getDayWindowInTimeZone,
  getDstRegimeAtInstant,
  getLocalParts,
  getSessionIntervalsInWindow,
  getTimeZoneAbbr,
  getUpcomingDstTransitions,
  localToUtcMs,
} from '../lib/timezone';

interface OverlapTimelineProps {
  nowMs: number;
  sessions: Record<SessionId, SessionConfig>;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  onChangeDisplayTimeZone: (tz: string) => void;
  onSetOverlapAlarm: (overlapId: OverlapId, edge: 'start' | 'end') => void;
  compact?: boolean;
}

const REFERENCE_PRESETS = [
  { id: 'today', label: 'Today', dateKey: '' },
  { id: 'winter', label: 'Jan 15 (Std)', dateKey: '2026-01-15' },
  { id: 'us_dst', label: 'Mar 16 (US Only)', dateKey: '2026-03-16' },
  { id: 'uk_dst', label: 'Mar 31 (UK BST)', dateKey: '2026-03-31' },
  { id: 'au_fall', label: 'Apr 8 (AU AEST)', dateKey: '2026-04-08' },
  { id: 'summer', label: 'Jul 15 (Summer)', dateKey: '2026-07-15' },
  { id: 'au_spring', label: 'Oct 7 (AU AEDT)', dateKey: '2026-10-07' },
  { id: 'uk_fall', label: 'Oct 28 (UK Only)', dateKey: '2026-10-28' },
  { id: 'us_fall', label: 'Nov 4 (All Std)', dateKey: '2026-11-04' },
];

export const OverlapTimeline: React.FC<OverlapTimelineProps> = ({
  nowMs,
  sessions,
  displayTimeZone,
  timeFormat,
  onChangeDisplayTimeZone,
  onSetOverlapAlarm,
  compact = false,
}) => {
  const [selectedDateKey, setSelectedDateKey] = useState<string>(''); // empty means "Today"

  const todayDateKey = useMemo(
    () => getLocalParts(nowMs, displayTimeZone).dateKey,
    [nowMs, displayTimeZone]
  );

  const isToday = !selectedDateKey || selectedDateKey === todayDateKey;

  const dayWindow = useMemo(() => {
    if (isToday) {
      return getDayWindowInTimeZone(nowMs, displayTimeZone);
    }
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    if (!y || !m || !d) {
      return getDayWindowInTimeZone(nowMs, displayTimeZone);
    }
    const bounds = getDayBoundariesForOverlapDate(y, m, d, displayTimeZone);
    const label = new Intl.DateTimeFormat('en-US', {
      timeZone: displayTimeZone,
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(bounds.windowStartUtc + 3600000 * 12));
    return {
      ...bounds,
      dateKey: selectedDateKey,
      label,
    };
  }, [isToday, selectedDateKey, nowMs, displayTimeZone]);

  const spanMs = Math.max(1, dayWindow.windowEndUtc - dayWindow.windowStartUtc);
  const spanHours = Math.round(spanMs / 3600000);

  const intervals = useMemo(
    () =>
      getSessionIntervalsInWindow(
        sessions,
        dayWindow.windowStartUtc,
        dayWindow.windowEndUtc
      ),
    [sessions, dayWindow.windowStartUtc, dayWindow.windowEndUtc]
  );

  const overlaps = useMemo(
    () => computeOverlapsFromIntervals(intervals),
    [intervals]
  );

  const visibleOverlaps = useMemo(
    () =>
      overlaps.filter(
        (o) => o.endUtc > dayWindow.windowStartUtc && o.startUtc < dayWindow.windowEndUtc
      ),
    [overlaps, dayWindow.windowStartUtc, dayWindow.windowEndUtc]
  );

  const dstRegime = useMemo(
    () => getDstRegimeAtInstant(sessions, dayWindow.windowStartUtc + spanMs / 2),
    [sessions, dayWindow.windowStartUtc, spanMs]
  );

  const upcomingTransitions = useMemo(() => {
    if (compact) return [];
    const anchorMs = isToday ? nowMs : dayWindow.windowStartUtc;
    return getUpcomingDstTransitions(sessions, anchorMs, 370);
  }, [compact, isToday, nowMs, dayWindow.windowStartUtc, sessions]);

  const nowPercent = isToday
    ? ((nowMs - dayWindow.windowStartUtc) / spanMs) * 100
    : -1;

  const startTzAbbr = getTimeZoneAbbr(dayWindow.windowStartUtc, displayTimeZone);
  const endTzAbbr = getTimeZoneAbbr(dayWindow.windowEndUtc - 1000, displayTimeZone);
  const tzAbbrHeader =
    startTzAbbr === endTzAbbr ? startTzAbbr : `${startTzAbbr} → ${endTzAbbr}`;

  // Exact real-time positions for hour ticks so 23h spring-forward & 25h fall-back days render accurately
  const hourTickMarks = useMemo(() => {
    const [y, m, d] = dayWindow.dateKey.split('-').map(Number);
    const hours = [0, 3, 6, 9, 12, 15, 18, 21, 24];
    return hours.map((hr) => {
      let tickUtc: number;
      if (hr === 24) {
        tickUtc = dayWindow.windowEndUtc;
      } else {
        tickUtc = localToUtcMs(y, m, d, hr, 0, displayTimeZone);
      }
      const pct = Math.max(0, Math.min(100, ((tickUtc - dayWindow.windowStartUtc) / spanMs) * 100));
      const label =
        hr === 24
          ? '24:00'
          : timeFormat === '24h'
          ? `${String(hr).padStart(2, '0')}:00`
          : hr === 0
          ? '12a'
          : hr < 12
          ? `${hr}a`
          : hr === 12
          ? '12p'
          : `${hr - 12}p`;
      return { hr, pct, label };
    });
  }, [dayWindow.dateKey, dayWindow.windowStartUtc, dayWindow.windowEndUtc, displayTimeZone, spanMs, timeFormat]);

  const getSegmentStyle = (startUtc: number, endUtc: number) => {
    const clampedStart = Math.max(dayWindow.windowStartUtc, startUtc);
    const clampedEnd = Math.min(dayWindow.windowEndUtc, endUtc);
    const leftPct = ((clampedStart - dayWindow.windowStartUtc) / spanMs) * 100;
    const widthPct = ((clampedEnd - clampedStart) / spanMs) * 100;
    return {
      left: `${Math.max(0, leftPct)}%`,
      width: `${Math.max(0.4, Math.min(100 - leftPct, widthPct))}%`,
    };
  };

  const jumpToWeekAfterTransition = (transitionUtc: number) => {
    // Advance to the first Wednesday after the weekend clock change so all 4 sessions are open on the chart
    const p = getLocalParts(transitionUtc, displayTimeZone);
    const daysToWed = (3 - p.weekday + 7) % 7 || 7;
    const target = addDaysToYmd(p.year, p.month, p.day, daysToWed);
    setSelectedDateKey(target.dateKey);
  };

  return (
    <div className="space-y-6">
      <section aria-label="Session Overlap Timeline" className="surface-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Session Overlap Timeline</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {dayWindow.label} · {spanHours}h day in{' '}
              <span className="text-slate-200 font-medium">{tzAbbrHeader}</span> ({displayTimeZone})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!compact && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <input
                  type="date"
                  aria-label="Inspect calendar date"
                  value={isToday ? todayDateKey : selectedDateKey}
                  onChange={(e) => setSelectedDateKey(e.target.value)}
                  className="min-h-[40px] rounded-lg bg-slate-900 border border-slate-700/80 px-2.5 py-1.5 text-xs font-mono text-slate-200 focus-visible:outline-2 focus-visible:outline-teal-400 cursor-pointer"
                />
              </div>
            )}

            <label className="sr-only" htmlFor="timeline-tz-select">
              Display timezone
            </label>
            <select
              id="timeline-tz-select"
              value={displayTimeZone}
              onChange={(e) => onChangeDisplayTimeZone(e.target.value)}
              className="min-h-[40px] rounded-lg bg-slate-900 border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-200 focus-visible:outline-2 focus-visible:outline-teal-400 cursor-pointer"
            >
              {DISPLAY_TIMEZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active DST Regime for Selected Calendar Date */}
        <div
          className={`rounded-xl px-4 py-3 text-xs border ${
            dstRegime.usUkMismatch
              ? 'bg-amber-500/8 border-amber-400/25 text-amber-200'
              : 'bg-slate-900/70 border-slate-800/80 text-slate-300'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {dstRegime.entries.map((entry) => (
              <span key={entry.sessionId} className="inline-flex items-center gap-1 tabular-nums">
                <span className="font-semibold text-slate-100">{entry.city}</span>
                <span className={entry.isDst ? 'text-teal-300' : 'text-slate-400'}>
                  {entry.tzAbbr}
                </span>
                <span className="text-slate-500">({entry.utcOffsetLabel})</span>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-slate-400">{dstRegime.summary}</p>
        </div>

        {/* Divergent DST Week Preset Selector */}
        {!compact && (
          <div className="flex items-center gap-1.5 overflow-x-auto terminal-scroll pb-1">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-800/80">
              {REFERENCE_PRESETS.map((preset) => {
                const isActive = preset.id === 'today' ? isToday : selectedDateKey === preset.dateKey;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedDateKey(preset.dateKey)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-teal-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Horizontal Session Bar Chart */}
        <div className="overflow-x-auto terminal-scroll pb-2">
          <div className="min-w-[640px] space-y-3">
            {/* Hour axis labels */}
            <div className="grid grid-cols-[118px_1fr] items-center gap-3">
              <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider truncate">
                {tzAbbrHeader}
              </div>
              <div className="relative h-5">
                {hourTickMarks.map((tick) => (
                  <span
                    key={tick.hr}
                    className="absolute top-0 text-[11px] font-mono tabular-nums text-slate-500"
                    style={{
                      left: `${tick.pct}%`,
                      transform:
                        tick.hr === 0
                          ? 'none'
                          : tick.hr === 24
                          ? 'translateX(-100%)'
                          : 'translateX(-50%)',
                    }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Session Rows */}
            <div className="relative space-y-2.5 pt-1">
              {SESSION_ORDER.map((sid) => {
                const cfg = sessions[sid];
                const rowIntervals = intervals.filter((i) => i.sessionId === sid);
                const regimeEntry = dstRegime.entries.find((e) => e.sessionId === sid);
                return (
                  <div key={sid} className="grid grid-cols-[118px_1fr] items-center gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center justify-between pr-1">
                        <span className="text-xs font-semibold text-slate-200 truncate">{cfg.city}</span>
                        <span className="text-[10px] font-mono text-slate-500">{regimeEntry?.tzAbbr}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                        {cfg.openTime}–{cfg.closeTime} loc
                      </div>
                    </div>

                    <div className="relative h-8 rounded-lg bg-slate-900/90 border border-slate-800/70 overflow-hidden">
                      {hourTickMarks.slice(1, -1).map((tick) => (
                        <div
                          key={tick.hr}
                          className="pointer-events-none absolute top-0 bottom-0 w-px bg-slate-800/70"
                          style={{ left: `${tick.pct}%` }}
                        />
                      ))}

                      {visibleOverlaps
                        .filter((o) => o.primary)
                        .map((ov, idx) => (
                          <div
                            key={`${ov.id}-${idx}`}
                            className="pointer-events-none absolute top-0 bottom-0 bg-blue-500/12 border-x border-blue-400/35"
                            style={getSegmentStyle(ov.startUtc, ov.endUtc)}
                          />
                        ))}

                      {rowIntervals.map((iv) => (
                        <div
                          key={`${iv.sessionId}-${iv.startUtc}`}
                          className="absolute top-1.5 bottom-1.5 rounded-md flex items-center px-2 overflow-hidden shadow-sm"
                          style={{
                            ...getSegmentStyle(iv.startUtc, iv.endUtc),
                            backgroundColor: `${cfg.color}CC`,
                          }}
                          title={`${cfg.city} (${iv.localDateKey}): ${formatTimeInZone(iv.startUtc, displayTimeZone, timeFormat)}–${formatTimeInZone(iv.endUtc, displayTimeZone, timeFormat)} · UTC ${formatTimeInZone(iv.startUtc, 'UTC', timeFormat)}–${formatTimeInZone(iv.endUtc, 'UTC', timeFormat)}`}
                        >
                          <span className="text-[10px] font-mono font-semibold text-slate-950 truncate">
                            {formatTimeInZone(iv.startUtc, displayTimeZone, timeFormat)}–
                            {formatTimeInZone(iv.endUtc, displayTimeZone, timeFormat)}
                          </span>
                        </div>
                      ))}

                      {isToday && nowPercent >= 0 && nowPercent <= 100 && (
                        <div
                          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-teal-300 z-10"
                          style={{ left: `${nowPercent}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Overlap Highlight Summary Track */}
              <div className="grid grid-cols-[118px_1fr] items-center gap-3 pt-1">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-blue-300">
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Overlaps</span>
                </div>
                <div className="relative h-7 rounded-lg bg-slate-900/60 border border-slate-800/60 overflow-hidden">
                  {visibleOverlaps.length === 0 ? (
                    <div className="h-full flex items-center px-3 text-[11px] text-slate-500">
                      No active session overlaps on this date (weekend).
                    </div>
                  ) : (
                    visibleOverlaps.map((ov, idx) => (
                      <div
                        key={`${ov.id}-band-${idx}`}
                        className={`absolute top-1 bottom-1 rounded flex items-center px-2 overflow-hidden ${
                          ov.primary
                            ? 'bg-gradient-to-r from-teal-400 to-blue-500 text-slate-950 font-semibold'
                            : 'bg-indigo-500/35 text-indigo-100 border border-indigo-400/30'
                        }`}
                        style={getSegmentStyle(ov.startUtc, ov.endUtc)}
                        title={`${ov.label}: ${formatDurationCompact(ov.durationMinutes)}`}
                      >
                        <span className="text-[10px] truncate">
                          {ov.primary ? 'LDN–NYC' : ov.id === 'sydney_tokyo' ? 'SYD–TYO' : 'TYO–LDN'}{' '}
                          · {formatDurationCompact(ov.durationMinutes)}
                        </span>
                      </div>
                    ))
                  )}

                  {isToday && nowPercent >= 0 && nowPercent <= 100 && (
                    <div
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-teal-300 z-10"
                      style={{ left: `${nowPercent}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Exact Calculated Overlap List */}
        <div className="border-t border-slate-800/80 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-200">Calculated Overlap Windows</h3>
            <span className="text-xs text-slate-500">
              Computed per calendar date from IANA UTC intervals
            </span>
          </div>

          {visibleOverlaps.length === 0 ? (
            <p className="text-sm text-slate-400 py-3">
              No sessions overlap on {dayWindow.label}. Select a weekday or any DST preset above.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {visibleOverlaps.map((ov, idx) => {
                const isLive = isToday && nowMs >= ov.startUtc && nowMs < ov.endUtc;
                const ovTzStart = getTimeZoneAbbr(ov.startUtc, displayTimeZone);
                const ovTzEnd = getTimeZoneAbbr(ov.endUtc, displayTimeZone);
                const ovTzLabel = ovTzStart === ovTzEnd ? ovTzStart : `${ovTzStart}→${ovTzEnd}`;
                return (
                  <div
                    key={`${ov.id}-row-${idx}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`text-sm font-semibold ${
                            ov.primary ? 'text-blue-300' : 'text-slate-200'
                          }`}
                        >
                          {ov.label}
                        </span>
                        {ov.primary && (
                          <span className="text-xs font-medium text-teal-400">· Peak Window</span>
                        )}
                        {isLive && (
                          <span className="text-xs font-semibold text-emerald-400">· ACTIVE NOW</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
                        {formatTimeInZone(ov.startUtc, displayTimeZone, timeFormat)} –{' '}
                        {formatTimeInZone(ov.endUtc, displayTimeZone, timeFormat)} {ovTzLabel}{' '}
                        <span className="text-slate-500">
                          · UTC {formatTimeInZone(ov.startUtc, 'UTC', timeFormat)}–
                          {formatTimeInZone(ov.endUtc, 'UTC', timeFormat)} (
                          {formatDurationCompact(ov.durationMinutes)})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSetOverlapAlarm(ov.id, 'start')}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <BellPlus className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
                        <span>Start Alarm</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Dynamic Upcoming DST Transition Calendar (US, UK, Australia) */}
      {!compact && upcomingTransitions.length > 0 && (
        <section className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Upcoming DST Transitions (Next 12 Months)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Detected dynamically from browser IANA timezone rules for US, UK, and Australia. Select
              any transition to inspect the week immediately after clocks change.
            </p>
          </div>

          <div className="divide-y divide-slate-800/70">
            {upcomingTransitions.map((ev) => (
              <div
                key={`${ev.sessionId}-${ev.transitionUtc}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className="font-semibold text-slate-100">{ev.city}</span>
                    <span
                      className={`text-xs font-medium ${
                        ev.direction === 'spring_forward' ? 'text-teal-400' : 'text-amber-400'
                      }`}
                    >
                      {ev.direction === 'spring_forward' ? 'Spring forward (+1h)' : 'Fall back (−1h)'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {ev.oldAbbr} → {ev.newAbbr}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                    {formatShortDateInZone(ev.transitionUtc, displayTimeZone)}{' '}
                    {formatTimeInZone(ev.transitionUtc, displayTimeZone, timeFormat)}{' '}
                    {getTimeZoneAbbr(ev.transitionUtc, displayTimeZone)} · UTC{' '}
                    {formatShortDateInZone(ev.transitionUtc, 'UTC')}{' '}
                    {formatTimeInZone(ev.transitionUtc, 'UTC', timeFormat)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => jumpToWeekAfterTransition(ev.transitionUtc)}
                  className="min-h-[36px] px-3 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-medium text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span>Inspect Week</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
