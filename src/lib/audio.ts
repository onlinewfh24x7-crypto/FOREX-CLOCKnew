import { AlarmTone } from '../types/forex';

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
    sharedAudioCtx.onstatechange = () => {
      audioUnlocked = sharedAudioCtx?.state === 'running';
    };
  }
  return sharedAudioCtx;
}

export function isAudioUnlocked(): boolean {
  return audioUnlocked && sharedAudioCtx !== null && sharedAudioCtx.state === 'running';
}

export async function unlockAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Silent short oscillator pulse to satisfy strict mobile Safari/Chrome autoplay locks
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
    audioUnlocked = ctx.state === 'running';
    return audioUnlocked;
  } catch {
    audioUnlocked = false;
    return false;
  }
}

export async function playAlarmTone(tone: AlarmTone = 'chime', volume = 0.25): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    audioUnlocked = ctx.state === 'running';
    if (ctx.state !== 'running') {
      return false;
    }

    const now = ctx.currentTime;

    if (tone === 'chime') {
      // Four-note ascending terminal chime (C5 -> E5 -> G5 -> C6)
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(volume, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.6);
      });
    } else if (tone === 'pulse') {
      // Soft triple-tone alert pulse
      const times = [0, 0.28, 0.56];
      times.forEach((t) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(622.25, now + t);
        gain.gain.setValueAtTime(0.0001, now + t);
        gain.gain.exponentialRampToValueAtTime(volume * 0.9, now + t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + 0.24);
      });
    } else {
      // Crisp bell harmonic
      const harmonics = [
        { freq: 880, amp: 1 },
        { freq: 1760, amp: 0.45 },
        { freq: 2640, amp: 0.2 },
      ];
      [0, 0.65].forEach((offset) => {
        harmonics.forEach((h) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(h.freq, now + offset);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(volume * h.amp * 0.7, now + offset + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.85);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.9);
        });
      });
    }

    return true;
  } catch {
    audioUnlocked = false;
    return false;
  }
}
