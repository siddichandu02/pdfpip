/**
 * Small paper-like sound effects, made on the fly with the Web Audio API.
 * Nothing is downloaded. Sounds are off until the person turns them on, and
 * the choice is remembered on this device.
 */

export type SoundName = 'pop' | 'rustle' | 'chime' | 'bonk' | 'tick';

export const SOUND_KEY = 'pdfpip:sound';

/** One tone or noise burst inside a sound. Times are in seconds from the start. */
export interface Note {
  kind: 'tone' | 'noise';
  at: number;
  length: number;
  /** Start and end pitch in Hz (tones) or filter centre (noise). */
  from: number;
  to: number;
  gain: number;
  wave?: OscillatorType;
}

/** Recipes kept as data so they can be tested without a speaker. */
export const SOUNDS: Record<SoundName, readonly Note[]> = {
  // A file lands in the list: a short rounded blip that rises.
  pop: [{ kind: 'tone', at: 0, length: 0.09, from: 420, to: 880, gain: 0.22, wave: 'sine' }],
  // A file is taken out: a quick sheet-of-paper swish.
  rustle: [
    { kind: 'noise', at: 0, length: 0.12, from: 2600, to: 1400, gain: 0.16 },
    { kind: 'noise', at: 0.07, length: 0.1, from: 3400, to: 1800, gain: 0.1 },
  ],
  // The job is done: two bright notes, a fifth apart.
  chime: [
    { kind: 'tone', at: 0, length: 0.32, from: 784, to: 784, gain: 0.16, wave: 'triangle' },
    { kind: 'tone', at: 0.11, length: 0.5, from: 1175, to: 1175, gain: 0.14, wave: 'triangle' },
  ],
  // Something failed: a soft low bonk that drops.
  bonk: [{ kind: 'tone', at: 0, length: 0.22, from: 240, to: 130, gain: 0.22, wave: 'sine' }],
  // Toggles and small picks.
  tick: [{ kind: 'tone', at: 0, length: 0.035, from: 1500, to: 1100, gain: 0.08, wave: 'square' }],
};

/** How long a sound lasts, for tests and for knowing when to stop its nodes. */
export function soundLength(name: SoundName): number {
  return Math.max(...SOUNDS[name].map((n) => n.at + n.length));
}

// --- on / off --------------------------------------------------------------

const listeners = new Set<() => void>();
let enabled: boolean | null = null;

function readSaved(): boolean {
  try {
    return globalThis.localStorage?.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function soundOn(): boolean {
  if (enabled === null) enabled = readSaved();
  return enabled;
}

export function setSoundOn(on: boolean) {
  enabled = on;
  try {
    if (on) globalThis.localStorage?.setItem(SOUND_KEY, 'on');
    else globalThis.localStorage?.removeItem(SOUND_KEY);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tests only: forget the cached choice so the next read comes from storage. */
export function resetSoundForTests() {
  enabled = null;
  ctx = null;
}

// --- playing ---------------------------------------------------------------

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

function noise(ac: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.3), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/**
 * Play a sound if sounds are on. Safe to call anywhere: it does nothing
 * when sound is off, when the browser has no Web Audio, or before the
 * browser allows audio.
 */
export function playSound(name: SoundName, { force = false } = {}) {
  if (!force && !soundOn()) return;
  const ac = audio();
  if (!ac) return;
  if (ac.state === 'suspended') void ac.resume().catch(() => {});
  const start = ac.currentTime + 0.01;
  const master = ac.createGain();
  master.gain.value = 0.6;
  master.connect(ac.destination);

  for (const n of SOUNDS[name]) {
    const t0 = start + n.at;
    const t1 = t0 + n.length;
    const env = ac.createGain();
    // Quick attack, smooth fall: no clicks at either end.
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(n.gain, t0 + Math.min(0.012, n.length / 4));
    env.gain.exponentialRampToValueAtTime(0.0001, t1);
    env.connect(master);

    if (n.kind === 'tone') {
      const osc = ac.createOscillator();
      osc.type = n.wave ?? 'sine';
      osc.frequency.setValueAtTime(n.from, t0);
      if (n.to !== n.from) osc.frequency.exponentialRampToValueAtTime(n.to, t1);
      osc.connect(env);
      osc.start(t0);
      osc.stop(t1 + 0.02);
    } else {
      const src = ac.createBufferSource();
      src.buffer = noise(ac);
      const band = ac.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 1.4;
      band.frequency.setValueAtTime(n.from, t0);
      band.frequency.exponentialRampToValueAtTime(n.to, t1);
      src.connect(band).connect(env);
      src.start(t0);
      src.stop(t1 + 0.02);
    }
  }
}
