import React from 'react';
import { BellPlus, Info } from 'lucide-react';
import { SessionId, SessionStatus, TimeFormat } from '../types/forex';
import { formatTimeInZone, getTimeZoneAbbr } from '../lib/timezone';
import { SessionCards } from './SessionCards';

interface SessionsViewProps {
  statuses: SessionStatus[];
  nowMs: number;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  onSetAlarm: (sessionId: SessionId, type: 'open' | 'close') => void;
}

export const SessionsView: React.FC<SessionsViewProps> = ({
  statuses,
  nowMs,
  displayTimeZone,
  timeFormat,
  onSetAlarm,
}) => {
  const refAbbr = getTimeZoneAbbr(nowMs, displayTimeZone);

  return (
    <div className="space-y-6">
      <SessionCards
        statuses={statuses}
        nowMs={nowMs}
        displayTimeZone={displayTimeZone}
        timeFormat={timeFormat}
        onSetAlarm={onSetAlarm}
      />

      {/* Compact Reference Table: Local vs Converted */}
      <section className="surface-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-100">Session Schedule Matrix</h3>
          <span className="text-xs text-slate-400">
            Converted live to {refAbbr} &amp; IST / ET
          </span>
        </div>

        <div className="overflow-x-auto terminal-scroll">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-800/80 text-slate-400">
                <th className="py-3 px-5 font-medium">Session</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Local Hours</th>
                <th className="py-3 px-4 font-medium">UTC</th>
                <th className="py-3 px-4 font-medium">India (IST)</th>
                <th className="py-3 px-4 font-medium">New York (ET)</th>
                <th className="py-3 px-4 font-medium">DST</th>
                <th className="py-3 px-5 font-medium text-right">Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {statuses.map((st) => {
                const iv = st.currentInterval ?? st.nextInterval;
                const localAbbr = getTimeZoneAbbr(iv.startUtc, st.config.timeZone);
                const etAbbr = getTimeZoneAbbr(iv.startUtc, 'America/New_York');

                return (
                  <tr key={st.config.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-slate-200 whitespace-nowrap">
                      {st.config.city}{' '}
                      <span className="font-mono font-normal text-slate-500">
                        {st.config.shortLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                      <span className={st.isOpen ? 'text-emerald-400' : 'text-slate-500'}>
                        {st.isOpen ? 'OPEN' : 'CLOSED'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {st.config.openTime}–{st.config.closeTime} {localAbbr}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {formatTimeInZone(iv.startUtc, 'UTC', timeFormat)}–
                      {formatTimeInZone(iv.endUtc, 'UTC', timeFormat)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {formatTimeInZone(iv.startUtc, 'Asia/Kolkata', timeFormat)}–
                      {formatTimeInZone(iv.endUtc, 'Asia/Kolkata', timeFormat)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {formatTimeInZone(iv.startUtc, 'America/New_York', timeFormat)}–
                      {formatTimeInZone(iv.endUtc, 'America/New_York', timeFormat)}{' '}
                      <span className="text-slate-500">{etAbbr}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                      {st.isDst ? 'Active' : 'Standard'}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSetAlarm(st.config.id, st.isOpen ? 'close' : 'open')}
                        className="inline-flex items-center gap-1 text-teal-300 hover:text-teal-200 font-medium cursor-pointer"
                      >
                        <BellPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{st.isOpen ? 'Close' : 'Open'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="surface-panel rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-400 leading-relaxed">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          These session times represent conventional reference hours for Sydney (08:00–17:00),
          Tokyo (09:00–18:00), London (08:00–17:00), and New York (08:00–17:00) local time on
          weekdays. Forex is a decentralized OTC market, so opening/closing times can differ across
          brokers and public holidays. You can customize any session&apos;s local hours in Settings.
        </p>
      </div>
    </div>
  );
};
