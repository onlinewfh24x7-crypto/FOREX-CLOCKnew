import React from 'react';
import { BellPlus, CalendarClock, Layers } from 'lucide-react';
import { OverlapInterval, SessionConfig, SessionId, SessionStatus, TimeFormat } from '../types/forex';
import {
  NextMarketEvent,
  formatCountdown,
  formatTimeInZone,
  getTimeZoneAbbr,
} from '../lib/timezone';

interface CountdownBannerProps {
  nowMs: number;
  activeSessions: SessionStatus[];
  activeOverlaps: OverlapInterval[];
  isWeekend: boolean;
  nextEvent: NextMarketEvent;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  sessions: Record<SessionId, SessionConfig>;
  onQuickAlarm: (sessionId?: SessionId, overlapId?: OverlapInterval['id'], eventType?: 'open' | 'close') => void;
}

export const CountdownBanner: React.FC<CountdownBannerProps> = ({
  nowMs,
  activeSessions,
  activeOverlaps,
  isWeekend,
  nextEvent,
  displayTimeZone,
  timeFormat,
  onQuickAlarm,
}) => {
  const remainingMs = Math.max(0, nextEvent.targetUtc - nowMs);
  const primaryOverlap = activeOverlaps.find((o) => o.primary);
  const activeOverlap = primaryOverlap ?? activeOverlaps[0] ?? null;
  const tzAbbr = getTimeZoneAbbr(nextEvent.targetUtc, displayTimeZone);
  const targetTimeFormatted = formatTimeInZone(nextEvent.targetUtc, displayTimeZone, timeFormat);
  const targetDayFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone: displayTimeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(nextEvent.targetUtc));

  return (
    <section
      aria-label="Next Session Countdown"
      className="surface-panel rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-20 blur-3xl"
        style={{
          background: isWeekend
            ? 'radial-gradient(circle, #F59E0B, transparent 70%)'
            : primaryOverlap
            ? 'radial-gradient(circle, #3B82F6, transparent 70%)'
            : 'radial-gradient(circle, #14B8A6, transparent 70%)',
        }}
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
            <span className={isWeekend ? 'text-amber-400' : 'text-teal-400'}>
              {isWeekend
                ? 'MARKET CLOSED · WEEKEND'
                : `${activeSessions.length} ${activeSessions.length === 1 ? 'SESSION' : 'SESSIONS'} OPEN`}
            </span>
            {activeSessions.length > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-300">
                  {activeSessions.map((s) => s.config.city).join(', ')}
                </span>
              </>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-semibold text-slate-50 tracking-tight">
            {isWeekend
              ? `Next Market Open: ${nextEvent.title.replace(' Opens', '')}`
              : nextEvent.title}
          </h2>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <CalendarClock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>
                {targetDayFormatted} at {targetTimeFormatted} {tzAbbr}
              </span>
            </span>
            {activeOverlap && (
              <span className="inline-flex items-center gap-1.5 text-blue-300 font-medium">
                <Layers className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <span>
                  {activeOverlap.label} active · ends in {formatCountdown(activeOverlap.endUtc - nowMs)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end lg:items-center gap-4 shrink-0">
          <div className="text-left lg:text-right">
            <div className="text-xs text-slate-400">
              {nextEvent.type === 'open' ? 'Opens in' : 'Closes in'}
            </div>
            <div className="font-clock text-3xl sm:text-4xl font-semibold text-teal-300 mt-0.5">
              {formatCountdown(remainingMs)}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onQuickAlarm(
                nextEvent.sessionId,
                undefined,
                nextEvent.type === 'close' ? 'close' : 'open'
              )
            }
            className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-sm font-semibold hover:bg-teal-400 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
          >
            <BellPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Alert Me</span>
          </button>
        </div>
      </div>
    </section>
  );
};
