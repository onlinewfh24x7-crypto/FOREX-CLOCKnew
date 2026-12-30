import React from 'react';
import { TimeFormat } from '../types/forex';
import { getWorldClockInfo } from '../lib/timezone';

interface WorldClocksProps {
  nowMs: number;
  timeFormat: TimeFormat;
  showSeconds: boolean;
  displayTimeZone: string;
}

export const WorldClocks: React.FC<WorldClocksProps> = ({
  nowMs,
  timeFormat,
  showSeconds,
  displayTimeZone,
}) => {
  const primaryClocks = [
    getWorldClockInfo('india', 'India', 'IST Reference', 'Asia/Kolkata', nowMs, timeFormat, true),
    getWorldClockInfo('newyork', 'New York', 'Wall Street', 'America/New_York', nowMs, timeFormat, true),
  ];

  const secondaryClocks = [
    getWorldClockInfo('sydney', 'Sydney', 'Australia', 'Australia/Sydney', nowMs, timeFormat),
    getWorldClockInfo('tokyo', 'Tokyo', 'Japan', 'Asia/Tokyo', nowMs, timeFormat),
    getWorldClockInfo('london', 'London', 'United Kingdom', 'Europe/London', nowMs, timeFormat),
  ];

  const indiaOffset = primaryClocks[0].offsetMinutes;
  const nyOffset = primaryClocks[1].offsetMinutes;
  const diffHours = (indiaOffset - nyOffset) / 60;
  const diffLabel = Number.isInteger(diffHours)
    ? `${diffHours}h`
    : `${Math.floor(diffHours)}h ${Math.round((diffHours % 1) * 60)}m`;

  return (
    <section aria-label="World Clocks" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-100">World Clocks</h2>
        <p className="text-xs text-slate-400 tabular-nums">
          India is {diffLabel} ahead of New York · Auto DST via IANA
        </p>
      </div>

      {/* Primary Hero Clocks: India & New York */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {primaryClocks.map((clock) => {
          const isRef = clock.timeZone === displayTimeZone;
          return (
            <div
              key={clock.id}
              className={`rounded-2xl p-5 sm:p-6 transition-colors surface-panel ${
                isRef ? 'border-teal-400/35' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-slate-200 text-sm">{clock.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{clock.tzAbbr}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{clock.utcOffsetLabel}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {clock.timeZone}
                    {clock.isDst ? ' · Daylight Saving Active' : ''}
                    {isRef ? ' · Display Base' : ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="font-clock text-4xl sm:text-5xl font-semibold text-slate-50 tracking-tight">
                  {clock.timeFormatted}
                </span>
                {showSeconds && (
                  <span className="font-clock text-xl sm:text-2xl font-medium text-teal-400/90">
                    :{clock.secondsFormatted}
                  </span>
                )}
                {clock.periodFormatted && (
                  <span className="ml-1 text-sm font-semibold text-slate-400">
                    {clock.periodFormatted}
                  </span>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>{clock.weekdayFormatted}</span>
                <span className="tabular-nums text-slate-300">{clock.dateFormatted}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Market Centers: Sydney, Tokyo, London */}
      <div className="surface-panel rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80 grid grid-cols-1 sm:grid-cols-3">
        {secondaryClocks.map((clock) => (
          <div key={clock.id} className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-200">
                <span>{clock.label}</span>
                <span className="text-xs font-normal text-slate-500">{clock.tzAbbr}</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500 truncate">
                {clock.weekdayFormatted.slice(0, 3)}, {clock.dateFormatted.replace(/ \d{4}$/, '')}
                {clock.isDst ? ' · DST' : ''}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-clock text-xl font-semibold text-slate-100">
                {clock.timeFormatted}
                {clock.periodFormatted ? (
                  <span className="ml-1 text-xs font-medium text-slate-400">
                    {clock.periodFormatted}
                  </span>
                ) : null}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">{clock.utcOffsetLabel}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
