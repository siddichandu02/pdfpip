import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { MarkPhotosSettings } from '../../workers/mark-photos-protocol';
import type { MarkPhotosJob } from '../../workers/useMarkPhotosJob';
import { ImageMarkTool } from './ImageMarkTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as MarkPhotosJob,
  start: vi.fn(),
  reset: vi.fn(),
  loadLogo: vi.fn(),
}));
vi.mock('../drop/preview', () => ({
  isPdf: () => false,
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useMarkPhotosJob', () => ({
  useMarkPhotosJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the canvases.
vi.mock('./usePhotoCanvas', () => {
  const canvas = { width: 1000, height: 800 };
  return {
    usePhotoCanvas: (f: File) =>
      f.name.startsWith('bad') ? { canvas: null, failed: true } : { canvas, failed: false },
  };
});
vi.mock('./MarkedPhoto', () => ({ MarkedPhoto: () => <i data-testid="marked-photo" /> }));
vi.mock('./markArt', () => ({
  LOGO_ACCEPT: 'image/*',
  wordsArt: async () => ({ light: { width: 400, height: 100 }, dark: null }),
  loadMarkLogo: (f: File) => state.loadLogo(f),
  artBlobs: async () => ({ light: new Blob(['x']), dark: null }),
}));

const tool = getTool('image-watermark') as ToolInfo;
const jpg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

async function setup(...files: File[]) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <ImageMarkTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), files);
  await screen.findByRole('heading', { name: 'Your watermark' });
  return user;
}
const sent = () => state.start.mock.calls.at(-1) as [File[], MarkPhotosSettings];

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.loadLogo.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('ImageMarkTool', () => {
  it('sends every photo with the chosen words, spot and look', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'));
    await user.clear(screen.getByRole('textbox', { name: 'Words' }));
    expect(screen.getByRole('button', { name: 'Watermark 2 photos' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'PROOF' }));
    await user.click(screen.getByRole('radio', { name: 'Top left' }));
    await user.click(screen.getByRole('radio', { name: 'Handwritten' }));
    await user.click(screen.getByRole('radio', { name: 'Coral' }));
    fireEvent.change(screen.getByLabelText('Strength'), { target: { value: '50' } });
    await user.click(screen.getByRole('button', { name: 'Watermark 2 photos' }));
    await waitFor(() => expect(state.start).toHaveBeenCalled());
    const [files, { mark }] = sent();
    expect(files.map((f) => f.name)).toEqual(['a.jpg', 'b.jpg']);
    expect(mark).toMatchObject({
      text: 'PROOF',
      font: 'hand',
      ink: '#ff6b8b',
      spot: { x: 0, y: 0 },
    });
    expect(mark.looks.one.opacity).toBe(0.5);
  });

  it('moves the mark with the arrow keys and keeps a look per layout', async () => {
    const user = await setup(jpg('a.jpg'));
    const handle = await screen.findByTestId('mark-handle');
    handle.focus();
    await user.keyboard('{ArrowLeft}{ArrowUp}{ArrowRight}{ArrowRight}');
    await user.click(screen.getByRole('radio', { name: 'Tiled across' }));
    expect(screen.queryByTestId('mark-handle')).toBeNull();
    expect(screen.getByRole('slider', { name: 'Angle' })).toHaveAttribute('aria-valuenow', '30');
    await user.click(screen.getByRole('radio', { name: 'One' }));
    expect(screen.getByRole('slider', { name: 'Angle' })).toHaveAttribute('aria-valuenow', '0');
    await user.click(screen.getByRole('button', { name: 'Watermark photo' }));
    await waitFor(() => expect(state.start).toHaveBeenCalled());
    expect(sent()[1].mark.spot).toEqual({ x: 1, y: 0.97 });
  });

  it('takes a logo, offers to drop its white background, and says when it is not a picture', async () => {
    const user = await setup(jpg('a.jpg'));
    await user.click(screen.getByRole('radio', { name: 'Logo' }));
    expect(screen.getByRole('button', { name: 'Watermark photo' })).toBeDisabled();
    state.loadLogo.mockRejectedValueOnce(new Error('no'));
    await user.upload(screen.getByTestId('mark-logo-input'), jpg('x.jpg'));
    expect(await screen.findByRole('alert')).toHaveTextContent('x.jpg could not be opened');
    const pic = { width: 100, height: 50 };
    state.loadLogo.mockResolvedValueOnce({ name: 'logo.png', plain: pic, cut: pic });
    await user.upload(screen.getByTestId('mark-logo-input'), jpg('logo.png'));
    expect(await screen.findByText('logo.png')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /white background/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Watermark photo' })).toBeEnabled();
  });

  it('shows another photo from the strip and names one that cannot be opened', async () => {
    const user = await setup(jpg('a.jpg'), jpg('bad.jpg'));
    await user.click(screen.getByRole('button', { name: 'Show bad.jpg' }));
    expect(screen.getByText(/bad.jpg could not be opened/)).toBeInTheDocument();
  });
});

describe('ImageMarkTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', ...files: File[]) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <ImageMarkTool tool={tool} />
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

  it('sets up a watermark in Spanish', async () => {
    const user = await inLocale('es', jpg('a.jpg'), jpg('bad.jpg'));
    await screen.findByRole('heading', { name: 'Tu marca de agua' });
    expect(screen.getByText('Las 2 fotos la llevan, ajustada a cada una.')).toBeVisible();
    await user.clear(screen.getByRole('textbox', { name: 'Palabras' }));
    await user.click(screen.getByRole('button', { name: 'NO COPIAR' }));
    await user.click(screen.getByRole('radio', { name: 'Arriba a la izquierda' }));
    await user.click(screen.getByRole('radio', { name: 'A mano' }));
    await user.click(screen.getByRole('radio', { name: 'Rosa coral' }));
    expect(screen.getByText('(Rosa coral)')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Contorno' }));
    expect(screen.getByText('25% del ancho de la foto')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Ver bad.jpg' }));
    expect(screen.getByText('No se pudo abrir bad.jpg, así que se dejará fuera.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Marcar 2 fotos' }));
    await waitFor(() => expect(state.start).toHaveBeenCalled());
    expect(sent()[1].mark).toMatchObject({
      text: 'NO COPIAR',
      font: 'hand',
      ink: '#ff6b8b',
      edge: 'outline',
      spot: { x: 0, y: 0 },
    });
  });

  it('says in Hindi when a logo is not a picture', async () => {
    const user = await inLocale('hi', jpg('a.jpg'));
    await screen.findByRole('heading', { name: 'आपका वॉटरमार्क' });
    expect(screen.getByRole('button', { name: 'DO NOT COPY' })).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'लोगो' }));
    expect(screen.getByText('PNG, SVG, JPG या WebP।')).toBeVisible();
    state.loadLogo.mockRejectedValueOnce(new Error('no'));
    await user.upload(screen.getByTestId('mark-logo-input'), jpg('x.jpg'));
    expect(await screen.findByRole('alert')).toHaveTextContent('x.jpg तस्वीर के रूप में नहीं खुल सकी।');
    expect(screen.getByRole('button', { name: 'वॉटरमार्क लगाएं' })).toBeDisabled();
  });

  it('shows the done card in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['zip']),
      name: 'watermarked.zip',
      items: [
        { name: 'a.jpg', before: 4000, after: 2048 },
        { name: 'b.jpg', before: 4000, after: 2048, shrunk: true },
      ],
      skipped: [{ name: 'c.jpg', reason: 'broken' }],
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपके वॉटरमार्क लग गए' })).toBeVisible();
    expect(screen.getByText(/^2 फ़ोटो, 4(\.0)? KB।/)).toBeVisible();
    expect(screen.getByText(/b.jpg इस ब्राउज़र के लिए/)).toBeVisible();
    expect(screen.getByText(/c.jpg छोड़ दी गई: वह खुल नहीं सकी।/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'ZIP डाउनलोड करें' })).toBeInTheDocument();
  });
});
