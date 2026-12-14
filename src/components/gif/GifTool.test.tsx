import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { GifSettings } from '../../workers/gif-protocol';
import type { GifJob } from '../../workers/useGifJob';
import { GifTool } from './GifTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as GifJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useGifJob', () => ({
  useGifJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the photo copies.
vi.mock('../image-mark/usePhotoCanvas', () => ({
  drawPhoto: async (f: File) => {
    if (f.name.startsWith('bad')) throw new Error('no');
    return Object.assign(document.createElement('canvas'), { width: 400, height: 300 });
  },
}));

const tool = getTool('images-to-gif') as ToolInfo;
const jpg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
const save = () => screen.getByRole('button', { name: 'Make the GIF' });
const sent = () => state.start.mock.calls.at(-1) as [File[], GifSettings];

async function setup(...files: File[]) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <GifTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), files);
  await screen.findByRole('heading', { name: 'Your GIF' });
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('GifTool', () => {
  it('asks for a second photo, then sends the photos in order with the chosen look', async () => {
    const user = await setup(jpg('beach 1.jpg'));
    expect(save()).toBeDisabled();
    expect(screen.getByText(/at least one more photo/)).toBeInTheDocument();
    await user.upload(screen.getByTestId('file-input'), [jpg('b.jpg'), jpg('c.jpg')]);
    await vi.waitFor(() => expect(save()).toBeEnabled());

    fireEvent.change(screen.getByLabelText('Speed'), { target: { value: '0' } });
    await user.click(screen.getByRole('radio', { name: 'Once' }));
    await user.click(screen.getByRole('switch', { name: 'Play forward, then back' }));
    await user.click(screen.getByRole('switch', { name: 'Pause on the last photo' }));
    await user.click(screen.getByRole('radio', { name: 'Large' }));
    await user.click(screen.getByRole('radio', { name: 'Ink' }));
    expect(screen.getByText('4 frames, 0.3 s a pass. Made on this device.')).toBeInTheDocument();
    await user.click(save());
    const [files, s] = sent();
    expect(files.map((f) => f.name)).toEqual(['beach 1.jpg', 'b.jpg', 'c.jpg']);
    expect(s).toMatchObject({ width: 720, height: 540, name: 'beach.gif' });
    expect(s.look).toMatchObject({
      delay: 50,
      loop: 'once',
      bounce: true,
      holdLast: true,
      ground: '#16142b',
      smooth: true,
    });
  });

  it('only bounces with three photos or more', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'));
    const bounce = screen.getByRole('switch', { name: 'Play forward, then back' });
    expect(bounce).toBeDisabled();
    expect(screen.getByText('Needs three photos or more.')).toBeInTheDocument();
    await vi.waitFor(() => expect(save()).toBeEnabled());
    await user.click(save());
    expect(sent()[1].look.bounce).toBe(false);
  });

  it('shows every photo on the film strip and stops on the one clicked', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'), jpg('c.jpg'));
    const strip = screen.getByRole('list', { name: 'Frames' });
    expect(strip.querySelectorAll('button')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Show frame 3, c.jpg' }));
    expect(screen.getByTestId('gif-preview')).toHaveAttribute('data-frame', '2');
    expect(screen.getByRole('button', { name: 'Show frame 3, c.jpg' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    // Reduced motion starts paused; Play is there.
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
  });

  it('leaves out photos that do not open and says so', async () => {
    await setup(jpg('a.jpg'), jpg('bad.jpg'), jpg('c.jpg'));
    expect(await screen.findByText(/Left out bad.jpg/)).toBeInTheDocument();
  });

  it('shows the finished GIF with its frames and length', () => {
    state.job = {
      status: 'done',
      blob: new Blob(['GIF89a'], { type: 'image/gif' }),
      name: 'beach.gif',
      width: 480,
      height: 360,
      frames: 6,
      duration: 1800,
    };
    render(<GifTool tool={tool} />);
    expect(screen.getByRole('heading', { name: 'Your GIF is ready' })).toBeInTheDocument();
    expect(screen.getByText(/6 frames, 1.8 s a pass, 480 × 360 pixels/)).toBeInTheDocument();
  });
});

describe('GifTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', ...files: File[]) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <GifTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    if (files.length) await user.upload(screen.getByTestId('file-input'), files);
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('sets up a GIF in Spanish', async () => {
    const user = await inLocale('es', jpg('a.jpg'), jpg('bad.jpg'), jpg('c.jpg'));
    await screen.findByRole('heading', { name: 'Tu GIF' });
    expect(await screen.findByText('Se dejó fuera bad.jpg: no se pudo abrir.')).toBeVisible();
    const make = screen.getByRole('button', { name: 'Crear el GIF' });
    await vi.waitFor(() => expect(make).toBeEnabled());
    expect(screen.getByText('0,3 s por fotograma')).toBeVisible();
    expect(screen.getByText('3,3 fotogramas por segundo')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Velocidad'), { target: { value: '16' } });
    expect(screen.getByText('1 fotograma cada 2 s')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: '3 veces' }));
    expect(screen.getByText(/Se reproduce tres veces/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Grande' }));
    await user.click(screen.getByRole('radio', { name: 'Cielo' }));
    expect(screen.getByText('(Cielo)')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver fotograma 2, c.jpg' })).toBeVisible();
    expect(
      screen.getByText('2 fotogramas, 4 s por vuelta. Hecho en este dispositivo.'),
    ).toBeVisible();
    await user.click(make);
    expect(sent()[1].look).toMatchObject({ delay: 2000, loop: 'three', ground: '#9bdcf0' });
  });

  it('asks for one more photo in Hindi', async () => {
    await inLocale('hi', jpg('a.jpg'));
    await screen.findByRole('heading', { name: 'आपका GIF' });
    expect(screen.getByText('इसे चलाने के लिए कम से कम एक और फ़ोटो जोड़ें।')).toBeVisible();
    expect(screen.getByText('इसके लिए तीन या ज़्यादा फ़ोटो चाहिए।')).toBeVisible();
    expect(screen.getByRole('button', { name: 'GIF बनाएं' })).toBeDisabled();
  });

  it('shows the done card in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['GIF89a'], { type: 'image/gif' }),
      name: 'beach.gif',
      width: 480,
      height: 360,
      frames: 6,
      duration: 1800,
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपका GIF तैयार है' })).toBeVisible();
    expect(screen.getByText(/6 फ़्रेम, एक चक्कर 1.8 s, 480 × 360 पिक्सेल/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'नया बनाएं' })).toBeVisible();
  });
});
