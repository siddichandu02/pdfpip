import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { DEFAULT_IMAGE_OPTIONS } from '../../lib/pdf/page-images';
import { getTool, type ToolInfo } from '../../tools';
import type { PageImagesJob } from '../../workers/usePageImagesJob';
import { PdfImagesTool } from './PdfImagesTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 4 })),
  openPdfPages: vi.fn(async () => ({
    count: 4,
    render: vi.fn(async () => null),
    size: vi.fn(async () => ({ width: 612, height: 792 })),
    close: vi.fn(),
  })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as PageImagesJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/usePageImagesJob', () => ({
  usePageImagesJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('pdf-to-images') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <PdfImagesTool tool={tool} />
  </MotionConfig>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'report.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  await screen.findByRole('list', { name: 'Pages' });
  return { user, file, ...view };
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:shots');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('PdfImagesTool', () => {
  it('offers every page as a picture, with real pixel sizes', async () => {
    await setup();
    expect(screen.getByText('4 pages. Each one you pick becomes its own picture.')).toBeVisible();
    expect(await screen.findByTestId('px-150')).toHaveTextContent('1275 × 1650');
    expect(screen.getByTestId('px-300')).toHaveTextContent('2550 × 3300');
    expect(screen.getByRole('button', { name: 'Save 4 pictures' })).toBeEnabled();
    expect(screen.getByText('4 pictures in a ZIP')).toBeVisible();
  });

  it('picks pages by tapping the sheet or typing', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: /^Page 3, saved as/ }));
    expect(screen.getByRole('textbox', { name: 'Pages to save' })).toHaveValue('3');
    expect(screen.getByRole('button', { name: 'Save as a picture' })).toBeEnabled();
    expect(screen.getByText('report-page-3.png')).toBeVisible();

    const box = screen.getByRole('textbox', { name: 'Pages to save' });
    await user.clear(box);
    await user.type(box, '9');
    expect(screen.getByText(/past the end/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save as a picture' })).toBeDisabled();
  });

  it('sends the chosen pages and settings to the job', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('radio', { name: /JPG/ }));
    expect(screen.getByRole('slider', { name: 'JPG quality' })).toBeVisible();
    await user.click(screen.getByRole('radio', { name: /Print/ }));
    await user.click(screen.getByRole('radio', { name: 'Choose pages' }));
    await user.type(screen.getByRole('textbox', { name: 'Pages to save' }), '2-3');
    await user.click(screen.getByRole('button', { name: 'Save 2 pictures' }));
    expect(state.start).toHaveBeenCalledWith(file, [2, 3], {
      ...DEFAULT_IMAGE_OPTIONS,
      format: 'jpg',
      dpi: 300,
      which: 'some',
      ranges: '2-3',
    });
  });

  it('lists every picture on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(4096)], { type: 'application/zip' }),
      name: 'report-images.zip',
      files: [
        { name: 'report-page-1.png', size: 2048, width: 1275, height: 1650 },
        { name: 'report-page-2.png', size: 2048, width: 1275, height: 1650 },
      ],
    };
    render(ui());
    expect(screen.getByText('2 pictures (PNG) in one zip, 4 KB.', { exact: false })).toBeVisible();
    expect(screen.getByText('report-page-2.png')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change the settings' })).toBeVisible();
  });
});

describe('PdfImagesTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <PdfImagesTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('picks type, sharpness and pages in Spanish', async () => {
    const user = await inLocale('es');
    const file = new File([new Uint8Array(64)], 'report.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByTestId('file-input'), [file]);
    await screen.findByRole('list', { name: 'Páginas' });
    expect(screen.getByText('4 páginas. Cada una que elijas será su propia imagen.')).toBeVisible();
    expect(screen.getByText('4 imágenes en un ZIP')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Guardar 4 imágenes' })).toBeEnabled();

    await user.click(screen.getByRole('radio', { name: /JPG/ }));
    expect(screen.getByRole('slider', { name: 'Calidad JPG' })).toBeVisible();
    await user.click(screen.getByRole('radio', { name: /Impresión/ }));
    expect(screen.getByText(/Imprimir y ampliar. Los tamaños en píxeles/)).toBeVisible();

    await user.click(screen.getByRole('radio', { name: 'Elegir páginas' }));
    const box = screen.getByRole('textbox', { name: 'Páginas que guardar' });
    await user.type(box, '9');
    expect(screen.getByText(/La página 9 está después del final/)).toBeVisible();
    await user.clear(box);
    await user.type(box, '2');
    expect(screen.getByRole('button', { name: 'Guardar como imagen' })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Página 2, se guarda como report-page-2.jpg' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Página 1, se deja fuera' })).toBeInTheDocument();
  });

  it('says what was made in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(4096)], { type: 'application/zip' }),
      name: 'report-images.zip',
      files: [
        { name: 'report-page-1.png', size: 2048, width: 1275, height: 1650 },
        { name: 'report-page-2.png', size: 2048, width: 1275, height: 1650 },
      ],
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपकी तस्वीरें तैयार हैं' })).toBeInTheDocument();
    expect(screen.getByText(/एक ZIP में 2 तस्वीरें \(PNG\)/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'सेटिंग बदलें' })).toBeVisible();
  });
});
