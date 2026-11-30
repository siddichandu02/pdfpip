import { describe, expect, it } from 'vitest';
import {
  IDLE_SCENES,
  REACTIONS,
  SMALL_SCENES,
  heroPipReducer as reduce,
  initialHeroPip,
  moodOf,
  pickOther,
  type HeroPipEvent,
  type HeroPipState,
} from './heroPip';

const run = (events: HeroPipEvent[], from: HeroPipState = initialHeroPip()) =>
  events.reduce(reduce, from);

describe('hero Pip moods', () => {
  it('starts out idle, playing its first game', () => {
    const s = initialHeroPip('juggle');
    expect(moodOf(s)).toBe('idle');
    expect(s.scene).toBe('juggle');
  });

  it('turns to the visitor on hover and back to playing after', () => {
    const on = run([{ type: 'hover', on: true }]);
    expect(moodOf(on)).toBe('hover');
    expect(moodOf(reduce(on, { type: 'hover', on: false }))).toBe('idle');
  });

  it('a file dragged over the page beats hovering', () => {
    const s = run([
      { type: 'hover', on: true },
      { type: 'drag', on: true },
    ]);
    expect(moodOf(s)).toBe('drag');
    // Cancelling the drag goes back to the hover it interrupted.
    expect(moodOf(reduce(s, { type: 'drag', on: false }))).toBe('hover');
  });

  it('catches the file on drop and lets go on reset', () => {
    const s = run([{ type: 'drag', on: true }, { type: 'drop' }]);
    expect(s.drag).toBe(false);
    expect(moodOf(s)).toBe('caught');
    const back = reduce(s, { type: 'reset' });
    expect(moodOf(back)).toBe('idle');
    expect(back.take).toBe(s.take + 1);
  });

  it('a new drag while holding a file still shows the drag', () => {
    const s = run([{ type: 'drop' }, { type: 'drag', on: true }]);
    expect(moodOf(s)).toBe('drag');
  });

  it('reacts to a click and never repeats the same reaction twice in a row', () => {
    let s = initialHeroPip();
    let last = null;
    for (const roll of [0, 0, 0.5, 0.99, 0.99, 0.3]) {
      s = reduce(s, { type: 'click', roll });
      expect(moodOf(s)).toBe('react');
      expect(REACTIONS).toContain(s.reaction);
      expect(s.reaction).not.toBe(last);
      last = s.reaction;
    }
    const done = reduce(s, { type: 'react-done' });
    expect(moodOf(done)).toBe('idle');
    expect(done.take).toBe(s.take + 1);
  });

  it('ignores clicks while a file is being dragged', () => {
    const s = run([{ type: 'drag', on: true }]);
    expect(reduce(s, { type: 'click', roll: 0.2 })).toBe(s);
  });

  it('a click while hovering shows the reaction, then hovering again', () => {
    const s = run([
      { type: 'hover', on: true },
      { type: 'click', roll: 0.1 },
    ]);
    expect(moodOf(s)).toBe('react');
    expect(moodOf(reduce(s, { type: 'react-done' }))).toBe('hover');
  });

  it('a stray react-done or repeated hover changes nothing', () => {
    const s = initialHeroPip();
    expect(reduce(s, { type: 'react-done' })).toBe(s);
    expect(reduce(s, { type: 'hover', on: false })).toBe(s);
    expect(reduce(s, { type: 'reset' })).toBe(s);
  });
});

describe('hero Pip games', () => {
  it('moves on to a different game each time', () => {
    let s = initialHeroPip('tower');
    for (const roll of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
      const next = reduce(s, { type: 'next-scene', roll });
      expect(next.scene).not.toBe(s.scene);
      expect(next.take).toBe(s.take + 1);
      s = next;
    }
  });

  it('every game comes up eventually', () => {
    const seen = new Set<string>();
    let s = initialHeroPip('tower');
    for (let i = 0; i < 60; i++) {
      s = reduce(s, { type: 'next-scene', roll: (i * 0.37) % 1 });
      seen.add(s.scene);
    }
    expect([...seen].sort()).toEqual([...IDLE_SCENES].sort());
  });

  it('keeps to the small set on phones', () => {
    let s = initialHeroPip('tower');
    for (let i = 0; i < 20; i++) {
      s = reduce(s, { type: 'next-scene', roll: (i * 0.29) % 1, scenes: SMALL_SCENES });
      expect(SMALL_SCENES).toContain(s.scene);
    }
  });

  it('holds the game while Pip is busy with something else', () => {
    const busy = run([{ type: 'hover', on: true }]);
    expect(reduce(busy, { type: 'next-scene', roll: 0.5 })).toBe(busy);
    const holding = run([{ type: 'drop' }]);
    expect(reduce(holding, { type: 'next-scene', roll: 0.5 })).toBe(holding);
  });
});

describe('pickOther', () => {
  it('skips the one to avoid and stays in range at the edges', () => {
    expect(pickOther(['a', 'b', 'c'], 'a', 0)).toBe('b');
    expect(pickOther(['a', 'b', 'c'], 'a', 0.999)).toBe('c');
    expect(pickOther(['a', 'b', 'c'], null, 1)).toBe('c');
    expect(pickOther(['a'], 'a', 0.5)).toBe('a');
  });
});
