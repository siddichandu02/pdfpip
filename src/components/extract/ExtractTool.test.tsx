import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import type { FoundImage } from '../../lib/pdf/picture-names';
import { getTool, type ToolInfo } from '../../tools';
import type { PicturesJob, ScanJob } from '../../workers/usePicturesJob';
import { ExtractTool } from './ExtractTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 3 })),
}));

const img = (key: string, page: number, width: number, height: number, kind: FoundImage['kind']) =>
  ({
    key,
    pages: [page],
    width,
    height,
    kind,
    size: kind === 'jpg' ? 2048 : undefined,
    preview: new Uint8Array([1]),
    previewMime: 'image/png',
  }) satisfies FoundImage;

const state = vi.hoisted(() => ({
  scan: { status: 'idle' } as ScanJob,
  job: { status: 'idle' } as PicturesJob,
  start: vi.fn(),
  reset: vi.fn(),
  rescan: vi.fn(),
}));
vi.mock('../../workers/usePicturesJob', () => ({
  usePicturesJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
  usePictureScan: (file?: File) => ({
    scan: file ? state.scan : { status: 'idle' },
    rescan: state.rescan,
  }),
}));

const tool = getTool('extract-images') as ToolInfo;
const ui = () => (
  <MemoryRouter>
    <MotionConfig reducedMotion="always">
      <ExtractTool tool={tool} />
    </MotionConfig>
  </MemoryRouter>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'trip.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  return { user, file, ...view };
}

beforeEach(() => {
  state.scan = {
    status: 'done',
    pages: 3,
    skipped: 1,
    images: [
      img('4 0', 1, 1200, 800, 'jpg'),
      img('7 0', 2, 16, 16, 'png'),
      img('9 0', 3, 300, 400, 'png'),
    ],
  };
  state.job = { status: 'idle' };
  state.start.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pic');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('ExtractTool', () => {
  it('lists the pictures and hides tiny ones by default', async () => {
    await setup();
    expect(screen.getByText(/Found 3 pictures on 3 pages/)).toBeVisible();
    const list = screen.getByRole('list', { name: 'Pictures' });
    expect(list.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByRole('switch', { name: 'Skip tiny pictures' })).toBeChecked();
    expect(screen.getByText(/stored in a way we can’t read yet/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save 2 pictures' })).toBeEnabled();
  });

  it('leaves a picture out when tapped and sends the rest', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('button', { name: /^JPG picture, 1200 by 800/ }));
    expect(screen.getByRole('button', { name: /left out$/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.click(screen.getByRole('switch', { name: 'Skip tiny pictures' }));
    await user.click(screen.getByRole('button', { name: 'Save 2 pictures' }));
    expect(state.start).toHaveBeenCalledWith(file, ['7 0', '9 0']);
  });

  it('says so when there are no pictures, and points to pdf to images', async () => {
    state.scan = { status: 'done', pages: 2, skipped: 0, images: [] };
    await setup();
    expect(screen.getByRole('heading', { name: 'No pictures in this PDF' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'PDF to images' })).toBeVisible();
  });

  it('lists every file on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(4096)], { type: 'application/zip' }),
      name: 'trip-pictures.zip',
      files: [
        { name: 'trip-page-1-1.jpg', size: 2048, width: 1200, height: 800 },
        { name: 'trip-page-3-1.png', size: 2048, width: 300, height: 400 },
      ],
    };
    render(ui());
    expect(screen.getByText('2 pictures in one zip, 4 KB.', { exact: false })).toBeVisible();
    expect(screen.getByText('trip-page-3-1.png')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Pick other pictures' })).toBeVisible();
  });
});

describe('ExtractTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <ExtractTool tool={tool} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>,
    );
    await user.upload(
      screen.getByTestId('file-input'),
      new File([new Uint8Array(64)], 'trip.pdf', { type: 'application/pdf' }),
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('lists and picks the pictures in Spanish', async () => {
    const user = await inLocale('es');
    expect(
      screen.getByText('Hay 3 imágenes en 3 páginas. Toca una para dejarla fuera.'),
    ).toBeVisible();
    expect(screen.getByRole('switch', { name: 'Saltar imágenes diminutas' })).toBeChecked();
    expect(screen.getByText(/1 imagen mide menos de 48 píxeles/)).toHaveTextContent(
      'Están ocultas y no se guardan.',
    );
    expect(screen.getByText(/Hay 1 imagen más guardada/)).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Imagen JPG, 1200 por 800 píxeles, en página 1' }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Imagen JPG, 1200 por 800 píxeles, en página 1, se deja fuera',
      }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/Obtienes/)).toHaveTextContent(
      'Obtienes una imagen. Se guardan como PNG a tamaño completo.',
    );
    expect(screen.getByRole('button', { name: 'Guardar la imagen' })).toBeEnabled();
  });

  it('points to PDF to images in Hindi when there are no pictures', async () => {
    state.scan = { status: 'done', pages: 2, skipped: 0, images: [] };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'इस PDF में कोई तस्वीर नहीं' })).toBeVisible();
    expect(screen.getByText(/हमने सभी 2 पेज देख लिए/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'PDF से फ़ोटो' })).toBeVisible();
  });
});
