import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { ImageCompressJob } from '../../workers/useImageCompressJob';
import type { ImagePreviewState } from '../../workers/useImagePreview';
import { CompressImageTool } from './CompressImageTool';

vi.mock('../drop/preview', () => ({
  isPdf: () => false,
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as ImageCompressJob,
  start: vi.fn(),
  reset: vi.fn(),
  preview: { preview: null, busy: true, failed: false } as ImagePreviewState,
  previewFor: vi.fn(),
}));
vi.mock('../../workers/useImageCompressJob', () => ({
  useImageCompressJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
vi.mock('../../workers/useImagePreview', () => ({
  useImagePreview: (...args: unknown[]) => {
    state.previewFor(...args);
    return state.preview;
  },
}));

const heic = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('../../lib/image/heic', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/image/heic')>()),
  prefetchHeic: heic.prefetch,
}));

const tool = getTool('compress-image') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <CompressImageTool tool={tool} />
  </MotionConfig>
);

const jpg = (name: string, size = 4096) =>
  new File([new Uint8Array(size)], name, { type: 'image/jpeg' });

async function setup(files = [jpg('beach.jpg')]) {
  const user = userEvent.setup();
  const view = render(ui());
  await user.upload(screen.getByTestId('file-input'), files);
  const name = files.length > 1 ? `Compress ${files.length} photos` : 'Compress photo';
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button).toBeVisible());
  return { user, files, button, ...view };
}

const done = (
  over: Partial<Extract<ImageCompressJob, { status: 'done' }>> = {},
): ImageCompressJob => ({
  status: 'done',
  blob: new Blob(['x'], { type: 'image/jpeg' }),
  name: 'beach-compressed.jpg',
  items: [
    { name: 'beach-compressed.jpg', type: 'image/jpeg', before: 4000, after: 1000, kept: false },
  ],
  skipped: [],
  before: 4000,
  after: 1000,
  ...over,
});

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  state.previewFor.mockReset();
  state.preview = { preview: null, busy: true, failed: false };
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('CompressImageTool', () => {
  it('sends the photos with the chosen quality, type and size', async () => {
    const { user, files, button } = await setup();
    const slider = screen.getByLabelText('Quality');
    expect(slider).toHaveValue('75');
    fireEvent.change(slider, { target: { value: '40' } });
    await user.click(screen.getByRole('radio', { name: 'WebP' }));
    await user.click(screen.getByRole('radio', { name: '1920' }));
    await user.click(button);
    expect(state.start).toHaveBeenCalledWith(files, {
      quality: 0.4,
      format: 'webp',
      maxEdge: 1920,
    });
    // The live preview follows the same settings.
    expect(state.previewFor).toHaveBeenLastCalledWith(files[0], {
      quality: 0.4,
      format: 'webp',
      maxEdge: 1920,
    });
  });

  it('shows the real size of the preview', async () => {
    state.preview = {
      preview: { url: 'blob:after', bytes: 1024, type: 'image/jpeg', width: 400, height: 300 },
      busy: false,
      failed: false,
    };
    await setup();
    expect(screen.getByTestId('preview-size')).toHaveTextContent(/4 KB\s*to\s*1 KB\s*75% smaller/);
    expect(screen.getByTestId('photo-compare-after')).toHaveAttribute('src', 'blob:after');
  });

  it('turns quality off for PNG and says why', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.upload(screen.getByTestId('file-input'), [
      new File([new Uint8Array(64)], 'shot.png', { type: 'image/png' }),
    ]);
    const slider = await screen.findByLabelText('Quality');
    expect(slider).toBeDisabled();
    expect(screen.getByText(/PNG is saved without loss/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'JPG' }));
    expect(slider).toBeEnabled();
  });

  it('pages through several photos and offers one zip', async () => {
    const { user, files } = await setup([jpg('a.jpg'), jpg('b.jpg')]);
    expect(screen.getByText('Photo 1 of 2')).toBeVisible();
    expect(screen.getByText(/You get them back in one ZIP/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show the next photo' }));
    expect(screen.getByText('Photo 2 of 2')).toBeVisible();
    expect(state.previewFor).toHaveBeenLastCalledWith(files[1], expect.anything());
  });

  it('takes HEIC photos, fetches the decoder early and says they become JPG', async () => {
    heic.prefetch.mockReset();
    const photo = new File([new Uint8Array(64)], 'IMG_0042.HEIC');
    const { user, button } = await setup([photo]);
    expect(heic.prefetch).toHaveBeenCalled();
    expect(screen.getByText(/HEIC becomes JPG/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'WebP' }));
    expect(screen.queryByText(/HEIC becomes JPG/)).toBeNull();
    await user.click(button);
    expect(state.start).toHaveBeenCalledWith([photo], expect.objectContaining({ format: 'webp' }));
  });

  it('says a GIF keeps only its first frame', async () => {
    const { user } = await setup([
      new File([new Uint8Array(64)], 'wave.gif', { type: 'image/gif' }),
    ]);
    expect(screen.getByText(/GIF becomes PNG and keeps only its first frame/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'JPG' }));
    expect(
      screen.getByText(/See-through parts turn white\. A moving GIF keeps only/),
    ).toBeVisible();
  });

  it('says when a photo was too big to save at full size', () => {
    state.job = done({
      items: [
        {
          name: 'pano-compressed.jpg',
          type: 'image/jpeg',
          before: 4000,
          after: 1000,
          kept: false,
          shrunk: true,
        },
      ],
    });
    render(ui());
    expect(screen.getByText(/pano-compressed\.jpg was too big for this browser/)).toBeVisible();
  });

  it('explains a photo it cannot show', async () => {
    state.preview = { preview: null, busy: false, failed: true };
    await setup([new File([new Uint8Array(64)], 'phone.heic', { type: 'image/heic' })]);
    expect(screen.getByText(/cannot be shown in this browser/)).toBeVisible();
  });

  it('shows the saving and the left-out photos when done', () => {
    state.job = done({
      name: 'compressed-photos.zip',
      items: [
        { name: 'a-compressed.jpg', type: 'image/jpeg', before: 3000, after: 600, kept: false },
        { name: 'b.jpg', type: 'image/jpeg', before: 1000, after: 1000, kept: true },
      ],
      skipped: [{ name: 'phone.heic', reason: 'HEIC' }],
      after: 1600,
    });
    render(ui());
    expect(screen.getByRole('heading', { name: 'Your photos are smaller' })).toBeVisible();
    expect(screen.getByText(/2 photos compressed\. 1 kept as they were/)).toBeVisible();
    expect(screen.getByText(/Left out phone\.heic/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Download ZIP' })).toBeVisible();
  });

  it('does not claim the originals came back when a new type came out bigger', () => {
    state.job = done({
      name: 'logo-compressed.jpg',
      before: 1000,
      after: 1400,
      items: [
        { name: 'logo-compressed.jpg', type: 'image/jpeg', before: 1000, after: 1400, kept: false },
      ],
    });
    render(ui());
    expect(screen.getByRole('heading', { name: 'Your photo is ready' })).toBeVisible();
    expect(screen.getByText(/less tightly than the original/)).toBeVisible();
    expect(screen.queryByText(/you get the originals/)).toBeNull();
  });

  it('hands back the original when nothing got smaller', () => {
    state.job = done({
      after: 4000,
      items: [{ name: 'beach.jpg', type: 'image/jpeg', before: 4000, after: 4000, kept: true }],
    });
    render(ui());
    expect(screen.getByRole('heading', { name: 'This photo is already lean' })).toBeVisible();
  });
});

describe('CompressImageTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <CompressImageTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('sets quality, type and size in Spanish', async () => {
    const user = await inLocale('es');
    await user.upload(screen.getByTestId('file-input'), [jpg('a.jpg'), jpg('b.jpg')]);
    expect(await screen.findByRole('button', { name: 'Comprimir 2 fotos' })).toBeInTheDocument();
    expect(screen.getByText('Foto 1 de 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Calidad')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '1920' }));
    expect(
      screen.getByText(
        'Las fotos más grandes se reducen a 1920 px. Las más pequeñas quedan como están.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 fotos, 8 KB en total\. Te las devolvemos en un ZIP\./),
    ).toBeInTheDocument();
  });

  it('says what happened in Hindi', async () => {
    state.job = done({
      name: 'photos.zip',
      items: [
        { name: 'a.jpg', type: 'image/jpeg', before: 4000, after: 1000, kept: false },
        { name: 'b.jpg', type: 'image/jpeg', before: 4000, after: 4000, kept: true },
      ],
      skipped: [{ name: 'c.heic', reason: 'HEIC' }],
      before: 8000,
      after: 5000,
    });
    await inLocale('hi');
    expect(
      await screen.findByRole('heading', { name: 'आपकी फ़ोटो छोटी हो गईं' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 फ़ोटो छोटी की गईं।/)).toBeInTheDocument();
    expect(screen.getByText(/c\.heic छोड़ दी गई: वह यहाँ खुल नहीं सकी।/)).toBeInTheDocument();
    expect(screen.getByText(/कैमरा और लोकेशन की जानकारी हटा दी गई।/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ZIP डाउनलोड करें' })).toBeInTheDocument();
  });
});
