import React from 'react';
import { BellPlus } from 'lucide-react';
import { SessionId, SessionStatus, TimeFormat } from '../types/forex';
import { formatCountdown, formatTimeInZone, getTimeZoneAbbr } from '../lib/timezone';

interface SessionCardsProps {
  statuses: SessionStatus[];
  nowMs: number;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  onSetAlarm: (sessionId: SessionId, type: 'open' | 'close') => void;
}

export const SessionCards: React.FC<SessionCardsProps> = ({
  statuses,
  nowMs,
  displayTimeZone,
  timeFormat,
  onSetAlarm,
}) => {
  return (
    <section aria-label="Market Sessions" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-100">Market Sessions</h2>
        <p className="text-xs text-slate-400">
          Conventional reference hours converted to{' '}
          <span className="text-slate-200 font-medium">{getTimeZoneAbbr(nowMs, displayTimeZone)}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {statuses.map((st) => {
          const activeInterval = st.currentInterval ?? st.nextInterval;
          const nextTargetUtc = st.isOpen ? st.nextCloseUtc : st.nextInterval.startUtc;
          const displayOpen = formatTimeInZone(activeInterval.startUtc, displayTimeZone, timeFormat);
          const displayClose = formatTimeInZone(activeInterval.endUtc, displayTimeZone, timeFormat);
          const displayTzAbbrStart = getTimeZoneAbbr(activeInterval.startUtc, displayTimeZone);
          const displayTzAbbrEnd = getTimeZoneAbbr(activeInterval.endUtc, displayTimeZone);
          const displayTzLabel =
            displayTzAbbrStart === displayTzAbbrEnd
              ? displayTzAbbrStart
              : `${displayTzAbbrStart}→${displayTzAbbrEnd}`;
          const intervalLocalAbbr = getTimeZoneAbbr(activeInterval.startUtc, st.config.timeZone);
          const shiftsOnNextOpen = !st.isOpen && intervalLocalAbbr !== st.tzAbbr;

          return (
            <article
              key={st.config.id}
              className={`surface-panel rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                st.isOpen ? 'border-slate-700/80' : 'opacity-90'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: st.isOpen ? st.config.color : '#475569' }}
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-semibold text-slate-100">
                        {st.config.city}
                      </h3>
                      <span className="text-xs text-slate-500 font-mono">
                        {st.config.shortLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Local: {st.localTimeFormatted} {st.tzAbbr} · {st.localDateFormatted}
                      {st.isDst ? ' · DST' : ''}
                    </p>
                  </div>

                  <span
                    className={`text-xs font-semibold tracking-wide shrink-0 ${
                      st.isOpen ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {st.isOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${st.isOpen ? Math.max(2, st.progressPercent) : 0}%`,
                        backgroundColor: st.config.color,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">
                      {st.isOpen ? 'Session hours' : 'Next window'} ({displayTzLabel})
                    </div>
                    <div className="mt-0.5 font-mono text-slate-200 tabular-nums">
                      {displayOpen} – {displayClose}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-500">
                      {st.isOpen ? 'Closes in' : 'Opens in'}
                    </div>
                    <div className="mt-0.5 font-clock text-slate-100 font-medium">
                      {nextTargetUtc ? formatCountdown(nextTargetUtc - nowMs) : '--'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 tabular-nums">
                  Local: {st.config.openTime}–{st.config.closeTime} {intervalLocalAbbr}
                  {shiftsOnNextOpen && (
                    <span className="ml-1 text-amber-400 font-medium">
                      (DST shift)
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => onSetAlarm(st.config.id, st.isOpen ? 'close' : 'open')}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-teal-300 hover:bg-teal-500/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BellPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{st.isOpen ? 'Close Alarm' : 'Open Alarm'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
