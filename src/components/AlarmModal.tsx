import React, { useEffect, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import {
  AlarmItem,
  AlarmRepeat,
  AlarmTone,
  AlarmTriggerType,
  OverlapId,
  SessionConfig,
  SessionId,
} from '../types/forex';
import {
  DISPLAY_TIMEZONE_OPTIONS,
  OVERLAP_DEFINITIONS,
  SESSION_ORDER,
} from '../lib/timezone';
import { getCustomAlarmUtcMs, getDefaultCustomDateTimeInZone, suggestAlarmLabel } from '../lib/alarms';
import { playAlarmTone } from '../lib/audio';

interface AlarmModalProps {
  isOpen: boolean;
  editingAlarm: AlarmItem | null;
  preset?: {
    type?: AlarmTriggerType;
    sessionId?: SessionId;
    overlapId?: OverlapId;
  } | null;
  sessions: Record<SessionId, SessionConfig>;
  displayTimeZone: string;
  defaultTone: AlarmTone;
  onClose: () => void;
  onSave: (alarm: AlarmItem) => void;
  onSoundUnlocked?: (ready: boolean) => void;
}

export const AlarmModal: React.FC<AlarmModalProps> = ({
  isOpen,
  editingAlarm,
  preset,
  sessions,
  displayTimeZone,
  defaultTone,
  onClose,
  onSave,
  onSoundUnlocked,
}) => {
  const [type, setType] = useState<AlarmTriggerType>('session_open');
  const [sessionId, setSessionId] = useState<SessionId>('london');
  const [overlapId, setOverlapId] = useState<OverlapId>('london_newyork');
  const [customDateTime, setCustomDateTime] = useState<string>(() =>
    getDefaultCustomDateTimeInZone(displayTimeZone)
  );
  const [customTimeZone, setCustomTimeZone] = useState<string>(displayTimeZone);
  const [label, setLabel] = useState<string>('');
  const [labelTouched, setLabelTouched] = useState<boolean>(false);
  const [repeat, setRepeat] = useState<AlarmRepeat>('daily');
  const [advanceMinutes, setAdvanceMinutes] = useState<0 | 5 | 10 | 15 | 30>(10);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [notificationEnabled, setNotificationEnabled] = useState<boolean>(true);
  const [tone, setTone] = useState<AlarmTone>(defaultTone);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingAlarm) {
      setType(editingAlarm.type);
      setSessionId(editingAlarm.sessionId ?? 'london');
      setOverlapId(editingAlarm.overlapId ?? 'london_newyork');
      setCustomDateTime(
        editingAlarm.customDateTime ?? getDefaultCustomDateTimeInZone(displayTimeZone)
      );
      setCustomTimeZone(editingAlarm.customTimeZone ?? displayTimeZone);
      setLabel(editingAlarm.label);
      setLabelTouched(true);
      setRepeat(editingAlarm.repeat);
      setAdvanceMinutes(editingAlarm.advanceMinutes);
      setSoundEnabled(editingAlarm.soundEnabled);
      setNotificationEnabled(editingAlarm.notificationEnabled);
      setTone(editingAlarm.tone);
    } else {
      const initType = preset?.type ?? 'session_open';
      const initSid = preset?.sessionId ?? 'london';
      const initOid = preset?.overlapId ?? 'london_newyork';
      setType(initType);
      setSessionId(initSid);
      setOverlapId(initOid);
      setCustomDateTime(getDefaultCustomDateTimeInZone(displayTimeZone));
      setCustomTimeZone(displayTimeZone);
      setLabel(suggestAlarmLabel(initType, sessions, initSid, initOid));
      setLabelTouched(false);
      setRepeat(initType === 'custom' ? 'once' : 'daily');
      setAdvanceMinutes(initType === 'custom' ? 0 : 10);
      setSoundEnabled(true);
      setNotificationEnabled(true);
      setTone(defaultTone);
    }
  }, [isOpen, editingAlarm, preset, sessions, displayTimeZone, defaultTone]);

  useEffect(() => {
    if (!isOpen || labelTouched) return;
    setLabel(suggestAlarmLabel(type, sessions, sessionId, overlapId));
  }, [type, sessionId, overlapId, sessions, isOpen, labelTouched]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim() || suggestAlarmLabel(type, sessions, sessionId, overlapId);

    if (type === 'custom') {
      const targetUtc = getCustomAlarmUtcMs(customDateTime, customTimeZone);
      if (targetUtc === null) {
        setError('Please pick a valid date and time for this custom alarm.');
        return;
      }
      if (repeat === 'once' && targetUtc - advanceMinutes * 60000 <= Date.now()) {
        setError(
          advanceMinutes > 0
            ? `With a ${advanceMinutes}-minute advance alert, the ring time is already in the past. Choose a later time or reduce the advance alert.`
            : 'Choose a future date and time for a one-time alarm.'
        );
        return;
      }
    }

    const alarm: AlarmItem = {
      id: editingAlarm?.id ?? `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: trimmedLabel,
      type,
      sessionId: type === 'session_open' || type === 'session_close' ? sessionId : undefined,
      overlapId: type === 'overlap_start' || type === 'overlap_end' ? overlapId : undefined,
      customDateTime: type === 'custom' ? customDateTime : undefined,
      customTimeZone: type === 'custom' ? customTimeZone : undefined,
      repeat,
      advanceMinutes,
      soundEnabled,
      notificationEnabled,
      tone,
      enabled: editingAlarm ? editingAlarm.enabled : true,
      createdAt: editingAlarm?.createdAt ?? Date.now(),
      lastTriggeredKey: undefined,
      snoozedUntilUtc: undefined,
    };

    onSave(alarm);
    onClose();
  };

  const advanceOptions: Array<0 | 5 | 10 | 15 | 30> = [0, 5, 10, 15, 30];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alarm-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto terminal-scroll rounded-t-3xl sm:rounded-2xl surface-panel-elevated p-5 sm:p-6 shadow-2xl animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <h3 id="alarm-modal-title" className="text-lg font-semibold text-slate-100">
              {editingAlarm ? 'Edit Alarm' : 'New Market Alarm'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Session &amp; overlap alarms update automatically with Daylight Saving Time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alarm dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Trigger Type */}
          <div>
            <label htmlFor="alarm-type" className="block text-xs font-medium text-slate-300 mb-1.5">
              Trigger Event
            </label>
            <select
              id="alarm-type"
              value={type}
              onChange={(e) => setType(e.target.value as AlarmTriggerType)}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
            >
              <option value="session_open">Session Open</option>
              <option value="session_close">Session Close</option>
              <option value="overlap_start">Overlap Start</option>
              <option value="overlap_end">Overlap End</option>
              <option value="custom">Custom Date &amp; Time</option>
            </select>
          </div>

          {/* Session Picker */}
          {(type === 'session_open' || type === 'session_close') && (
            <div>
              <label htmlFor="alarm-session" className="block text-xs font-medium text-slate-300 mb-1.5">
                Market Session
              </label>
              <select
                id="alarm-session"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value as SessionId)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
              >
                {SESSION_ORDER.map((sid) => (
                  <option key={sid} value={sid}>
                    {sessions[sid].name} ({sessions[sid].openTime}–{sessions[sid].closeTime} local)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Overlap Picker */}
          {(type === 'overlap_start' || type === 'overlap_end') && (
            <div>
              <label htmlFor="alarm-overlap" className="block text-xs font-medium text-slate-300 mb-1.5">
                Session Overlap
              </label>
              <select
                id="alarm-overlap"
                value={overlapId}
                onChange={(e) => setOverlapId(e.target.value as OverlapId)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
              >
                {OVERLAP_DEFINITIONS.map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Custom Date / Time */}
          {type === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="alarm-custom-dt" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Date &amp; Time
                </label>
                <input
                  id="alarm-custom-dt"
                  type="datetime-local"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 font-mono focus-visible:outline-2 focus-visible:outline-teal-400"
                />
              </div>
              <div>
                <label htmlFor="alarm-custom-tz" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Timezone
                </label>
                <select
                  id="alarm-custom-tz"
                  value={customTimeZone}
                  onChange={(e) => setCustomTimeZone(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
                >
                  {DISPLAY_TIMEZONE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Label */}
          <div>
            <label htmlFor="alarm-label" className="block text-xs font-medium text-slate-300 mb-1.5">
              Alarm Label
            </label>
            <input
              id="alarm-label"
              type="text"
              value={label}
              maxLength={60}
              onChange={(e) => {
                setLabelTouched(true);
                setLabel(e.target.value);
              }}
              placeholder="e.g. Prepare EUR/USD watchlist"
              className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-teal-400"
            />
          </div>

          {/* Repeat & Advance Alert */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">Repeat</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                {(['once', 'daily'] as AlarmRepeat[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRepeat(r)}
                    className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      repeat === r
                        ? 'bg-teal-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r === 'once' ? 'One-time' : 'Daily'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="alarm-advance" className="block text-xs font-medium text-slate-300 mb-1.5">
                Advance Alert
              </label>
              <select
                id="alarm-advance"
                value={advanceMinutes}
                onChange={(e) => setAdvanceMinutes(Number(e.target.value) as 0 | 5 | 10 | 15 | 30)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
              >
                {advanceOptions.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins === 0 ? 'At exact time' : `${mins} minutes before`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sound & Tone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-2.5 min-h-[48px] cursor-pointer">
              <span className="text-sm text-slate-200">Play Sound</span>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="w-4 h-4 accent-teal-500 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-2.5 min-h-[48px] cursor-pointer">
              <span className="text-sm text-slate-200">Browser Notification</span>
              <input
                type="checkbox"
                checked={notificationEnabled}
                onChange={(e) => setNotificationEnabled(e.target.checked)}
                className="w-4 h-4 accent-teal-500 rounded cursor-pointer"
              />
            </label>
          </div>

          {soundEnabled && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Alarm tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as AlarmTone)}
                className="flex-1 min-h-[42px] rounded-xl bg-slate-900 border border-slate-700/80 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-400"
              >
                <option value="chime">Tone: Terminal Chime</option>
                <option value="pulse">Tone: Soft Pulse</option>
                <option value="bell">Tone: Crisp Bell</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  void playAlarmTone(tone).then((ok) => {
                    onSoundUnlocked?.(ok);
                  })
                }
                className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Preview</span>
              </button>
            </div>
          )}

          {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              {editingAlarm ? 'Save Changes' : 'Create Alarm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
