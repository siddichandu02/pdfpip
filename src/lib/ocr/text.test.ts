import { describe, expect, it } from 'vitest';
import {
  findSpan,
  isUnsure,
  joinTexts,
  layOut,
  readBlocks,
  textFileName,
  wordAt,
  wordsOf,
  type OcrWord,
} from './text';

const raw = (text: string, confidence = 95, x0 = 0) => ({
  text,
  confidence,
  bbox: { x0, y0: 10, x1: x0 + 50, y1: 30 },
});
const word = (text: string, sure = 95): OcrWord => ({ text, sure, x: 0, y: 0, w: 0.1, h: 0.1 });
const line = (...texts: string[]) => texts.map((t) => word(t));

describe('readBlocks', () => {
  it('keeps paragraphs and lines, with boxes as shares of the photo', () => {
    const got = readBlocks(
      [{ blocktype: 1, paragraphs: [{ lines: [{ words: [raw('Hello', 90, 100)] }] }] }],
      200,
      100,
    );
    expect(got).toEqual([[[{ text: 'Hello', sure: 90, x: 0.5, y: 0.1, w: 0.25, h: 0.2 }]]]);
  });

  it('leaves out pictures, scratches and lines of texture', () => {
    const got = readBlocks(
      [
        { blocktype: 10, paragraphs: [{ lines: [{ words: [raw('photo')] }] }] },
        {
          blocktype: 1,
          paragraphs: [
            {
              lines: [
                { words: [raw('ok'), raw('~', 5), raw('   ', 99)] },
                { words: [raw('|.', 30), raw('-_', 28)] },
                { words: null },
              ],
            },
            { lines: null },
          ],
        },
        { blocktype: 1, paragraphs: null },
      ],
      10,
      10,
    );
    expect(got.flat(2).map((w) => w.text)).toEqual(['ok']);
    expect(got).toHaveLength(1);
  });
});

describe('layOut', () => {
  const paragraphs = [[line('The', 'exam-'), line('ple', 'ends.')], [line('New', 'part')]];

  it('keeps the line breaks of the photo', () => {
    const { text, spans } = layOut(paragraphs, 'photo');
    expect(text).toBe('The exam-\nple ends.\n\nNew part');
    for (const s of spans) expect(text.slice(s.start, s.end)).toBe(s.word.text);
  });

  it('joins lines and split words when flowing', () => {
    const { text, spans } = layOut(paragraphs, 'flow');
    expect(text).toBe('The example ends.\n\nNew part');
    expect(text.slice(spans[1]?.start, spans[1]?.end)).toBe('exam');
    expect(text.slice(spans[2]?.start, spans[2]?.end)).toBe('ple');
  });

  it('keeps a hyphen before a name or a number', () => {
    expect(layOut([[line('Anne-'), line('Marie')]], 'flow').text).toBe('Anne- Marie');
    expect(layOut([[line('555-'), line('0182')]], 'flow').text).toBe('555- 0182');
  });
});

describe('finding words', () => {
  const laid = layOut([[line('to', 'be', 'or', 'not', 'to', 'be')]], 'photo');

  it('uses the exact place while the text is untouched', () => {
    expect(findSpan(laid, 4, laid.text)).toEqual([13, 15]);
    expect(wordAt(laid, laid.text, 14)).toBe(4);
  });

  it('counts copies of the word once the text was edited', () => {
    const edited = `Well, ${laid.text}`;
    expect(findSpan(laid, 5, edited)).toEqual([22, 24]);
    expect(findSpan(laid, 5, 'gone')).toBeNull();
    expect(findSpan(laid, 99, edited)).toBeNull();
    expect(wordAt(laid, edited, 3)).toBe(-1);
  });
});

describe('saving', () => {
  it('names each photo when there are several', () => {
    expect(joinTexts([{ name: 'a.jpg', text: ' hi ' }])).toBe('hi\n');
    expect(
      joinTexts([
        { name: 'a.jpg', text: 'hi' },
        { name: 'b.jpg', text: '' },
      ]),
    ).toBe('a.jpg\n\nhi\n\n\nb.jpg\n\n(no words found)\n');
  });

  it('names the file after the photo, or counts them', () => {
    expect(textFileName(['receipt.may.jpg'])).toBe('receipt.may.txt');
    expect(textFileName(['a.jpg', 'b.jpg'])).toBe('text-from-2-photos.txt');
  });

  it('marks words worth a second look', () => {
    const page = { name: 'a', picture: 0, paragraphs: [[[word('sure'), word('hmm', 50)]]] };
    expect(wordsOf(page).filter(isUnsure)).toHaveLength(1);
  });
});
