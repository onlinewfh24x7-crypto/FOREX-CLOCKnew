import React from 'react';
import { BellRing, Clock, X } from 'lucide-react';
import { ActiveAlert, TimeFormat } from '../types/forex';
import { formatTimeInZone } from '../lib/timezone';

interface ActiveAlertBannerProps {
  alert: ActiveAlert | null;
  displayTimeZone: string;
  timeFormat: TimeFormat;
  onDismiss: () => void;
  onSnooze: (alarmId: string, minutes: number) => void;
}

export const ActiveAlertBanner: React.FC<ActiveAlertBannerProps> = ({
  alert,
  displayTimeZone,
  timeFormat,
  onDismiss,
  onSnooze,
}) => {
  if (!alert) return null;

  return (
    <div
      role="alert"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-full sm:max-w-md z-50 rounded-2xl bg-slate-900 border border-teal-400/50 p-4 shadow-2xl shadow-slate-950/80 animate-panel-enter"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-500/20 flex items-center justify-center shrink-0">
          <BellRing className="w-5 h-5 text-teal-300" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-teal-400">
            Alarm · {formatTimeInZone(alert.triggeredAtUtc, displayTimeZone, timeFormat)}
          </div>
          <h4 className="text-sm font-semibold text-slate-100 mt-0.5">{alert.label}</h4>
          <p className="text-xs text-slate-400 mt-0.5">{alert.detail}</p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSnooze(alert.alarmId, 5)}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Snooze 5m</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[36px] px-3.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-xs font-semibold text-slate-950 cursor-pointer transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alarm alert"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
