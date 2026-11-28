import {
  SOUND_KEY,
  SOUNDS,
  playSound,
  resetSoundForTests,
  setSoundOn,
  soundLength,
  soundOn,
  subscribeSound,
  type SoundName,
} from './sound';

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  Q = new FakeParam();
  type = '';
  buffer: unknown = null;
  connect = vi.fn((n: unknown) => n);
  start = vi.fn();
  stop = vi.fn();
}
const made: FakeNode[] = [];
class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  createGain = () => track();
  createOscillator = () => track();
  createBufferSource = () => track();
  createBiquadFilter = () => track();
  createBuffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) });
}
function track() {
  const n = new FakeNode();
  made.push(n);
  return n;
}

beforeEach(() => {
  localStorage.clear();
  resetSoundForTests();
  made.length = 0;
  vi.stubGlobal('AudioContext', FakeAudioContext);
});
afterEach(() => vi.unstubAllGlobals());

describe('sound effects', () => {
  it('are off until turned on, and remember the choice', () => {
    expect(soundOn()).toBe(false);
    setSoundOn(true);
    expect(localStorage.getItem(SOUND_KEY)).toBe('on');
    resetSoundForTests();
    expect(soundOn()).toBe(true);
    setSoundOn(false);
    expect(localStorage.getItem(SOUND_KEY)).toBeNull();
  });

  it('tell subscribers when the choice changes', () => {
    const seen = vi.fn();
    const stop = subscribeSound(seen);
    setSoundOn(true);
    stop();
    setSoundOn(false);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('stay silent while off', () => {
    playSound('pop');
    expect(made).toHaveLength(0);
  });

  it('play every note of a sound once on', () => {
    setSoundOn(true);
    playSound('chime');
    const sources = made.filter((n) => n.start.mock.calls.length > 0);
    expect(sources).toHaveLength(SOUNDS.chime.length);
  });

  it('can play one sound while off when asked to (the toggle confirming itself)', () => {
    playSound('tick', { force: true });
    expect(made.some((n) => n.start.mock.calls.length > 0)).toBe(true);
  });

  it('do nothing in a browser without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    setSoundOn(true);
    expect(() => playSound('bonk')).not.toThrow();
    expect(made).toHaveLength(0);
  });

  it('are all short and quiet', () => {
    for (const name of Object.keys(SOUNDS) as SoundName[]) {
      expect(soundLength(name)).toBeLessThanOrEqual(0.7);
      for (const note of SOUNDS[name]) expect(note.gain).toBeLessThanOrEqual(0.25);
    }
  });
});
