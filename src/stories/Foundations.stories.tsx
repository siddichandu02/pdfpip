import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';

const ACCENTS = [
  { token: 'violet', use: 'Brand, Merge, Watermark, Redact' },
  { token: 'coral', use: 'Pip, Split, Compress' },
  { token: 'mint', use: 'Images to PDF, QR code' },
  { token: 'sunshine', use: 'Rotate, Resize, GIF' },
  { token: 'sky', use: 'Sign, Convert, Organize' },
];
const SURFACES = ['canvas', 'canvas-raised', 'surface', 'surface-strong', 'line', 'line-strong'];
const TEXT = ['fg', 'muted', 'violet-ink'];

/** Reads a CSS variable off <html> so the swatch shows the value for the current theme. */
function useToken(name: string) {
  const [value, setValue] = useState('');
  useEffect(() => {
    const read = () =>
      setValue(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim());
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, [name]);
  return value;
}

function Swatch({ token, note, big = false }: { token: string; note?: string; big?: boolean }) {
  const value = useToken(token);
  return (
    <figure className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
      <div className={big ? 'h-24' : 'h-14'} style={{ background: `var(--${token})` }} />
      <figcaption className="px-4 py-3">
        <p className="font-semibold">{token}</p>
        <p className="font-mono text-xs text-muted">{value}</p>
        {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
      </figcaption>
    </figure>
  );
}

/**
 * The design tokens behind every component. They live as CSS variables on
 * `<html data-theme>` (see src/index.css) and Tailwind maps them to utilities
 * like `bg-canvas`, `text-muted` and `shadow-glow-coral`. Flip the theme in the
 * toolbar: light mode uses deeper accents so text on them passes AA.
 */
const meta = {
  title: 'Foundations',
  tags: ['!autodocs'],
  parameters: { controls: { disable: true } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Colours: Story = {
  render: () => (
    <div className="mx-auto max-w-5xl space-y-10">
      <section>
        <h2 className="font-display text-2xl font-bold">Accents</h2>
        <p className="mt-1 text-sm text-muted">
          Each tool takes one, for its card, header glow and story.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {ACCENTS.map((a) => (
            <Swatch key={a.token} token={a.token} note={a.use} big />
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">Surfaces and lines</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {SURFACES.map((token) => (
            <Swatch key={token} token={token} />
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">Text</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {TEXT.map((token) => (
            <Swatch key={token} token={token} />
          ))}
        </div>
      </section>
    </div>
  ),
};

export const Type: Story = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <p className="text-xs font-semibold tracking-widest text-muted uppercase">
          Display, Bricolage Grotesque
        </p>
        <p className="mt-2 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
          Every PDF tool you need.
        </p>
        <p className="mt-3 font-display text-3xl font-bold tracking-tight">Your PDF is ready</p>
        <p className="mt-2 font-display text-xl font-bold">Merge PDF</p>
      </div>
      <div>
        <p className="text-xs font-semibold tracking-widest text-muted uppercase">
          Body, Plus Jakarta Sans
        </p>
        <p className="mt-2 max-w-prose text-lg">
          Merge, split, compress, sign and convert. Your files are processed on your device and
          never sent to a server.
        </p>
        <p className="mt-2 max-w-prose text-sm text-muted">
          Muted text for hints and details: 3 files joined, 24 pages, 1.2 MB.
        </p>
      </div>
      <div>
        <p className="text-xs font-semibold tracking-widest text-muted uppercase">
          Hindi falls back to a system face
        </p>
        <p className="mt-2 font-display text-3xl font-bold">आपकी फ़ाइल तैयार है</p>
      </div>
    </div>
  ),
};

export const Shadows: Story = {
  render: () => (
    <div className="mx-auto grid max-w-4xl gap-6 sm:grid-cols-3">
      {['shadow-soft', 'shadow-lifted', 'shadow-glow-violet'].map((shadow) => (
        <div key={shadow} className={`rounded-card border border-line bg-surface p-6 ${shadow}`}>
          <p className="font-semibold">{shadow}</p>
          <p className="mt-1 text-sm text-muted">
            {shadow === 'shadow-glow-violet'
              ? 'Accent glow on hover and focus'
              : 'Layered contact and ambient shadow'}
          </p>
        </div>
      ))}
    </div>
  ),
};
