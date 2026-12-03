import { describe, expect, it } from 'vitest';
import { scansAs, type Shot } from './check';
import { makeGrid, printCm, QUIET } from './code';
import {
  contentProblem,
  EMPTY_CONTENT,
  fullLink,
  payloadOf,
  qrName,
  type QrContent,
} from './content';
import { colorProblem, contrast, logoBox, logoHole, moduleTest, qrSvg } from './picture';

const link = (l: string): QrContent => ({ ...EMPTY_CONTENT, link: l });
const wifi = (w: Partial<QrContent['wifi']>): QrContent => ({
  ...EMPTY_CONTENT,
  kind: 'wifi',
  wifi: { ...EMPTY_CONTENT.wifi, ...w },
});
const grid = (text: string, level: 'M' | 'H' = 'M') => {
  const g = makeGrid(text, level);
  if (!g) throw new Error('does not fit');
  return g;
};

/** Paint the grid as plain squares, black on white, 4 px per module. */
function shoot(text: string, level: 'M' | 'H', withHole = false): Shot {
  const g = grid(text, level);
  const px = 4;
  const side = (g.size + QUIET * 2) * px;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  const hole = withHole ? logoHole(g.size) : undefined;
  const inHole = (r: number, c: number) =>
    !!hole && Math.min(r, c) >= hole.start && Math.max(r, c) < hole.start + hole.span;
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const r = Math.floor(y / px) - QUIET;
      const c = Math.floor(x / px) - QUIET;
      if (r < 0 || c < 0 || r >= g.size || c >= g.size) continue;
      if (g.dark(r, c) && !inHole(r, c)) data.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
  return { data, width: side, height: side };
}

describe('QR content', () => {
  it('adds https only where a link has no scheme', () => {
    expect(fullLink(' example.com/menu ')).toBe('https://example.com/menu');
    expect(fullLink('http://a.b')).toBe('http://a.b');
    expect(fullLink('mailto:hi@example.com')).toBe('mailto:hi@example.com');
    expect(fullLink('example.com:8080/x')).toBe('https://example.com:8080/x');
    expect(fullLink('  ')).toBe('');
  });

  it('writes Wi-Fi the way phones expect, escaping what they treat as punctuation', () => {
    expect(payloadOf(wifi({ name: 'Cafe; "Blue"', password: 'a:b\\c,d;' }))).toBe(
      'WIFI:T:WPA;S:Cafe\\; \\"Blue\\";P:a\\:b\\\\c\\,d\\;;;',
    );
    expect(payloadOf(wifi({ name: 'Open', password: 'left over', security: 'nopass' }))).toBe(
      'WIFI:T:nopass;S:Open;;',
    );
    expect(payloadOf(wifi({ name: 'x', password: 'secret123', hidden: true }))).toContain(
      'H:true;',
    );
    expect(payloadOf(wifi({ password: 'secret123' }))).toBe('');
  });

  it('says what is wrong', () => {
    expect(contentProblem(link('example.com'))).toBeNull();
    expect(contentProblem(link(''))).toBeNull();
    expect(contentProblem(link('hello there'))).toMatch(/spaces/);
    expect(contentProblem(link('example'))).toMatch(/full link/);
    expect(contentProblem(link('http://'))).toMatch(/does not look like a link/);
    expect(contentProblem(wifi({ name: 'Home' }))).toMatch(/Add the Wi-Fi password/);
    expect(contentProblem(wifi({ name: 'Home', password: 'short' }))).toMatch(/8 characters/);
    expect(contentProblem(wifi({ name: 'Home', security: 'nopass' }))).toBeNull();
  });

  it('names the file after what is inside, never after the password', () => {
    expect(qrName(link('www.Example.com/a?b'))).toBe('qr-example-com');
    expect(qrName(wifi({ name: 'Café Blue', password: 'topsecret' }))).toBe('qr-wifi-cafe-blue');
    expect(qrName({ ...EMPTY_CONTENT, kind: 'text', text: 'private' })).toBe('qr-code');
  });
});

describe('QR grid', () => {
  it.each([
    ['https://example.com', 'M'],
    ['naïve café, привет, नमस्ते, 你好 🦊', 'M'],
    ['x'.repeat(900), 'M'],
    ['WIFI:T:WPA;S:Home;P:pass\\;word;;', 'H'],
  ] as const)('%s scans back as the same words', (text, level) => {
    expect(scansAs(shoot(text, level), text)).toBe(true);
    expect(scansAs(shoot(text, level), `${text}!`)).toBe(false);
  });

  it.each(['hi', 'https://example.com/menu', 'x'.repeat(150), 'y'.repeat(600)])(
    'still scans with the middle taken out for a logo (%#)',
    (text) => {
      expect(scansAs(shoot(text, 'H', true), text)).toBe(true);
    },
  );

  it('gives up politely when nothing fits or there is no code', () => {
    expect(makeGrid('x'.repeat(3000), 'M')).toBeNull();
    const blank = { data: new Uint8ClampedArray(80 * 80 * 4).fill(255), width: 80, height: 80 };
    expect(scansAs(blank, 'x')).toBe(false);
  });

  it('asks for bigger prints as the code gets denser', () => {
    expect(printCm(21)).toBe(2);
    expect(printCm(57)).toBe(3.5);
    expect(printCm(177)).toBeGreaterThan(9);
  });
});

describe('QR picture', () => {
  const look = { shape: 'soft' as const, ink: '#16142b', paper: '#ffffff' };

  it('leaves the eyes and the logo hole out of the modules', () => {
    const g = grid('https://example.com', 'H');
    const hole = logoHole(g.size);
    expect(hole.span % 2).toBe(1);
    expect(hole.start * 2 + hole.span).toBe(g.size);
    const on = moduleTest(g, hole);
    expect(on(0, 0)).toBe(false);
    expect(on(g.size - 1, 0)).toBe(false);
    const mid = (g.size - 1) / 2;
    for (let i = hole.start; i < hole.start + hole.span; i++) expect(on(mid, i)).toBe(false);
    expect(on(-1, 3)).toBe(false);
  });

  it('keeps the logo inside its hole at its own proportions', () => {
    const b = logoBox({ start: 8, span: 5 }, 2);
    expect(b.w / b.h).toBeCloseTo(2);
    expect(b.x).toBeGreaterThan(8);
    expect(b.x + b.w).toBeLessThan(13);
    expect(b.y + b.h / 2).toBeCloseTo(10.5);
  });

  it.each(['blocks', 'soft', 'dots'] as const)('draws %s as valid SVG', (shape) => {
    const svg = qrSvg(
      grid('hello'),
      { ...look, shape },
      { dataUrl: 'data:image/png;base64,AA', aspect: 1 },
    );
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.querySelector('path')?.getAttribute('d')).not.toMatch(/NaN|undefined/);
    expect(doc.querySelector('image')).not.toBeNull();
  });

  it('warns about colours phones struggle with', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(colorProblem(look)).toBeNull();
    expect(colorProblem({ ...look, ink: '#dddddd' })).toMatch(/too close/);
    expect(colorProblem({ ...look, ink: '#ffffff', paper: '#000000' })).toMatch(/Swap/);
  });
});
