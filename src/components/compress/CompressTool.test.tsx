import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { CompressJob } from '../../workers/useCompressJob';
import { CompressTool } from './CompressTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 2 })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as CompressJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useCompressJob', () => ({
  useCompressJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('compress-pdf') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <CompressTool tool={tool} />
  </MotionConfig>
);

const done = (over: Partial<Extract<CompressJob, { status: 'done' }>> = {}): CompressJob => ({
  status: 'done',
  blob: new Blob(['x'], { type: 'application/pdf' }),
  name: 'brochure-compressed.pdf',
  before: 4 * 1024 * 1024,
  after: 1024 * 1024,
  images: 3,
  shrunk: 3,
  smaller: true,
  ...over,
});

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(2048)], 'brochure.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  const button = await screen.findByRole('button', { name: 'Compress PDF' });
  // The panel fades in; slow machines can catch it at opacity 0.
  await waitFor(() => expect(button).toBeVisible());
  return { user, file, ...view };
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:compress');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('CompressTool', () => {
  it('starts on balanced and explains each level', async () => {
    const { user } = await setup();
    expect(screen.getByRole('radio', { name: 'Balanced' })).toBeChecked();
    await waitFor(() => expect(screen.getByText(/re-saves large photos/)).toBeVisible());
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    await waitFor(() => expect(screen.getByText(/Photos stay exactly as they are/)).toBeVisible());
    expect(
      screen.getByText(
        'brochure.pdf is 2 KB. You get a smaller copy; the original is not changed.',
      ),
    ).toBeVisible();
  });

  it('sends the file and the picked level to the worker', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('radio', { name: 'Strong' }));
    await user.click(screen.getByRole('button', { name: 'Compress PDF' }));
    expect(state.start).toHaveBeenCalledWith({ file, level: 'strong' });
  });

  it('shows the suitcase while it works', () => {
    state.job = { status: 'running', stage: 'working', progress: 0.5 };
    render(ui());
    expect(screen.getByRole('progressbar', { name: 'Shrinking your PDF' })).toBeInTheDocument();
    expect(screen.getByTestId('step-announcer')).toHaveTextContent('Squeezing the photos');
  });

  it('shows old and new size when it got smaller', () => {
    state.job = done();
    render(ui());
    expect(screen.getByRole('heading', { name: 'Your PDF is smaller' })).toBeInTheDocument();
    expect(screen.getByText('3 photos re-saved.', { exact: false })).toBeInTheDocument();
    expect(
      screen.getByRole('figure', { name: '4 MB before, 1 MB after, 75% smaller' }),
    ).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
      'download',
      'brochure-compressed.pdf',
    );
  });

  it('hands back the original when it could not shrink', async () => {
    state.job = done({ smaller: false, after: 4 * 1024 * 1024, shrunk: 0 });
    const user = userEvent.setup();
    render(ui());
    expect(screen.getByRole('heading', { name: 'This PDF is already lean' })).toBeInTheDocument();
    expect(screen.queryByTestId('size-compare')).toBeNull();
    expect(screen.getByRole('link', { name: 'Download original' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try Strong' }));
    expect(state.reset).toHaveBeenCalled();
  });

  it('explains a failure and offers a retry', () => {
    state.job = {
      status: 'error',
      message: 'scan.pdf is password protected.',
      fileName: 'scan.pdf',
    };
    render(ui());
    expect(
      screen.getByRole('heading', { name: 'Your PDF was not compressed' }),
    ).toBeInTheDocument();
    expect(screen.getByText('scan.pdf is password protected.')).toBeInTheDocument();
  });
});

describe('CompressTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <CompressTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('offers the levels in Spanish', async () => {
    const user = await inLocale('es');
    const file = new File([new Uint8Array(2048)], 'folleto.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByTestId('file-input'), [file]);
    expect(await screen.findByRole('button', { name: 'Comprimir PDF' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '¿Cuánto más pequeño?' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Fuerte' }));
    expect(screen.getByText(/El archivo más pequeño\./)).toBeInTheDocument();
    expect(screen.getByText(/folleto\.pdf pesa 2 KB\./)).toBeInTheDocument();
  });

  it('shows the size drop in Hindi', async () => {
    state.job = done();
    await inLocale('hi');
    expect(await screen.findByRole('heading', { name: 'आपकी PDF छोटी हो गई' })).toBeInTheDocument();
    expect(screen.getByText('3 फ़ोटो दोबारा सेव हुईं।', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('figure', { name: 'पहले 4 MB, अब 1 MB, 75% छोटी' })).toBeInTheDocument();
    expect(screen.getByText('पहले से छोटी')).toBeInTheDocument();
  });

  it('says a lean file stays the same in Spanish', async () => {
    state.job = done({ smaller: false, after: 4 * 1024 * 1024 });
    await inLocale('es');
    expect(
      await screen.findByRole('heading', { name: 'Este PDF ya es ligero' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Probar Fuerte' })).toBeInTheDocument();
  });
});
