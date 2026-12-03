import { describe, expect, it, vi } from 'vitest';
import { OcrError, readPictures, readShare, type OcrCore, type OcrPicture } from './engine';

const picture = (name: string): OcrPicture => ({
  name,
  blob: { arrayBuffer: async () => new ArrayBuffer(4) } as Blob,
  width: 100,
  height: 100,
});
const json = JSON.stringify({
  blocks: [
    {
      blocktype: 1,
      paragraphs: [
        {
          lines: [
            { words: [{ text: 'Hi', confidence: 96, bbox: { x0: 0, y0: 0, x1: 10, y1: 10 } }] },
          ],
        },
      ],
    },
  ],
});

function fakeCore(over: { init?: number; open?: (n: number) => number } = {}) {
  let n = 0;
  const api = {
    Init: vi.fn(() => over.init ?? 0),
    SetVariable: vi.fn(),
    SetImageFile: vi.fn(() => over.open?.(n++) ?? 0),
    Recognize: vi.fn(() => 0),
    GetJSONText: () => json,
    End: vi.fn(),
  };
  const FS = { writeFile: vi.fn(), unlink: vi.fn() };
  const core = {
    FS,
    TessBaseAPI: class {
      constructor() {
        return api as unknown as this;
      }
    },
  } as unknown as OcrCore;
  return { core, api, FS };
}
const packs = [
  { code: 'eng', data: new Uint8Array([1]) },
  { code: 'hin', data: new Uint8Array([2]) },
];

describe('readPictures', () => {
  it('loads every language, lets the reader find the layout and reports progress', async () => {
    const { core, api, FS } = fakeCore();
    const seen: number[] = [];
    const listeners: ((p: number) => void)[] = [];
    const got = await readPictures(
      core,
      packs,
      [picture('a.png'), picture('b.png')],
      (stage, p) => stage === 'working' && seen.push(p),
      (fn) => listeners.push(fn),
    );
    expect(api.Init).toHaveBeenCalledWith(null, 'eng+hin', 1);
    expect(api.SetVariable).toHaveBeenCalledWith('tessedit_pageseg_mode', '3');
    expect(FS.writeFile).toHaveBeenCalledWith('./hin.traineddata', packs[1]?.data);
    expect(FS.unlink).toHaveBeenCalledTimes(2);
    expect(got.pages.map((p) => p.name)).toEqual(['a.png', 'b.png']);
    expect(seen).toEqual([0.5, 1]);
    expect(api.End).toHaveBeenCalled();
    expect(listeners).toHaveLength(1);
  });

  it('names photos it cannot open and reads the rest', async () => {
    const { core } = fakeCore({ open: (n) => (n === 0 ? 1 : 0) });
    const got = await readPictures(
      core,
      packs,
      [picture('bad.png'), picture('ok.png')],
      () => {},
      () => {},
    );
    expect(got.unreadable).toEqual(['bad.png']);
    expect(got.pages.map((p) => p.name)).toEqual(['ok.png']);
  });

  it('says so when nothing can be opened or a language is broken', async () => {
    const run = (over: Parameters<typeof fakeCore>[0]) =>
      readPictures(
        fakeCore(over).core,
        packs,
        [picture('a.png')],
        () => {},
        () => {},
      );
    await expect(run({ open: () => 1 })).rejects.toThrow(/could not be read/);
    await expect(run({ init: -1 })).rejects.toBeInstanceOf(OcrError);
  });

  it('does not count finding the lines as reading', () => {
    expect(readShare(0)).toBe(0);
    expect(readShare(30)).toBe(0);
    expect(readShare(65)).toBe(0.5);
    expect(readShare(100)).toBe(1);
  });
});
