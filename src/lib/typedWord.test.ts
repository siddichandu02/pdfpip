import { watchForWord } from './typedWord';

const feedAll = (feed: (k: string) => boolean, keys: string[]) => keys.map(feed);

describe('watchForWord', () => {
  it('answers true on the last letter of the word', () => {
    const feed = watchForWord('pip');
    expect(feedAll(feed, ['p', 'i', 'p'])).toEqual([false, false, true]);
  });

  it('ignores case and Shift', () => {
    const feed = watchForWord('pip');
    expect(feedAll(feed, ['Shift', 'P', 'i', 'Shift', 'P'])).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it('finds the word at the end of other letters', () => {
    const feed = watchForWord('pip');
    expect(feedAll(feed, ['p', 'p', 'i', 'p']).at(-1)).toBe(true);
  });

  it('starts over after another key or a finished word', () => {
    const feed = watchForWord('pip');
    expect(feedAll(feed, ['p', 'i', 'Enter', 'p'])).toEqual([false, false, false, false]);
    expect(feedAll(feed, ['i', 'p', 'i', 'p'])).toEqual([false, true, false, false]);
  });
});
