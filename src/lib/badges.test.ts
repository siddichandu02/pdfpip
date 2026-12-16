import { describe, expect, it } from 'vitest';
import {
  addFinish,
  BADGES_KEY,
  EMPTY,
  progressOf,
  readBadges,
  recordFinish,
  resetBadges,
  type BadgeState,
  type Finish,
} from './badges';

const noon = new Date(2026, 11, 15, 12, 0);
const at = (tool: string, more: Partial<Finish> = {}): Finish => ({
  tool,
  at: noon,
  offline: false,
  ...more,
});

describe('badges', () => {
  it('gives the first badge on the first result', () => {
    const { state, fresh } = addFinish(EMPTY, at('split'));
    expect(fresh).toEqual(['first']);
    expect(state).toEqual({ done: 1, tools: ['split'], earned: { first: noon.getTime() } });
  });

  it('gives the merge badge with the first merge, only once', () => {
    let s: BadgeState = EMPTY;
    const first = addFinish(s, at('merge'));
    expect(first.fresh).toEqual(['first', 'merge']);
    s = first.state;
    expect(addFinish(s, at('merge')).fresh).toEqual([]);
  });

  it('counts ten results and five different tools', () => {
    let s: BadgeState = EMPTY;
    const tools = [
      'split',
      'rotate',
      'sign',
      'compress',
      'split',
      'split',
      'split',
      'split',
      'split',
    ];
    for (const tool of tools) s = addFinish(s, at(tool)).state;
    expect(s.earned.explorer).toBeUndefined();
    const tenth = addFinish(s, at('convert'));
    expect(tenth.fresh).toEqual(['ten', 'explorer']);
    expect(progressOf('ten', tenth.state)).toEqual({ have: 10, need: 10 });
    expect(progressOf('explorer', s)).toEqual({ have: 4, need: 5 });
    expect(progressOf('first', s)).toBeNull();
  });

  it('notices results made offline and late at night', () => {
    expect(addFinish(EMPTY, at('rotate', { offline: true })).fresh).toEqual(['first', 'offline']);
    const late = new Date(2026, 11, 15, 2, 30);
    expect(addFinish(EMPTY, at('rotate', { at: late })).fresh).toEqual(['first', 'night']);
    const early = new Date(2026, 11, 15, 5, 0);
    expect(addFinish(EMPTY, at('rotate', { at: early })).fresh).toEqual(['first']);
  });

  it('saves to and reads from storage, and starts over', () => {
    localStorage.clear();
    expect(recordFinish(at('merge'))).toEqual(['first', 'merge']);
    expect(readBadges().done).toBe(1);
    expect(recordFinish(at('merge'))).toEqual([]);
    resetBadges();
    expect(readBadges()).toEqual(EMPTY);
  });

  it('reads broken data as a fresh start', () => {
    localStorage.setItem(BADGES_KEY, '{oops');
    expect(readBadges()).toEqual(EMPTY);
    localStorage.setItem(
      BADGES_KEY,
      JSON.stringify({ done: -3, tools: [1, 'qr'], earned: { ten: 'x', first: 5 } }),
    );
    expect(readBadges()).toEqual({ done: 0, tools: ['qr'], earned: { first: 5 } });
    localStorage.clear();
  });
});
