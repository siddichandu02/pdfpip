import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { SignJob } from '../../workers/useSignJob';
import { SignTool } from './SignTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 3 })),
  openPdfPages: vi.fn(async () => ({
    count: 3,
    render: vi.fn(async (page: number) => `blob:page-${page}`),
    close: vi.fn(),
  })),
}));

const sig = vi.hoisted(() => ({ blob: new Blob(['png'], { type: 'image/png' }), aspect: 0.25 }));
vi.mock('./ink', async (actual) => ({
  ...(await actual<typeof import('./ink')>()),
  signatureFromText: vi.fn(async (text: string) => (text.trim() ? sig : null)),
  signatureFromStrokes: vi.fn(async () => null),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as SignJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useSignJob', () => ({
  useSignJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('sign') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <SignTool tool={tool} />
  </MotionConfig>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'lease.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  await screen.findByText('Page 1 of 3');
  return { user, file, ...view };
}

const signButton = () => screen.getByRole('button', { name: 'Sign PDF' });

async function typeName(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('radio', { name: 'Type' }));
  await user.type(screen.getByLabelText('Your name'), 'Alex Morgan');
  return screen.findByTestId('signature-box', undefined, { timeout: 2000 });
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sign');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('SignTool', () => {
  it('waits for a signature before signing', async () => {
    await setup();
    expect(screen.getByText('Draw or type your signature to begin.')).toBeVisible();
    expect(signButton()).toBeDisabled();
    expect(screen.getByText('Your signature lands here')).toBeVisible();
  });

  it('shows the page faintly before there is a signature', async () => {
    const { user } = await setup();
    expect(await screen.findByTestId('empty-sheet-page')).toHaveAttribute('src', 'blob:page-1');
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByTestId('empty-sheet-page')).toHaveAttribute('src', 'blob:page-2');
  });

  it('signs the page shown where the signature was placed', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    const box = await typeName(user);
    expect(screen.getByText('Signs page 2. lease.pdf stays as it is.')).toBeVisible();

    box.focus();
    const x = Number(box.dataset.x);
    // Shift + arrow nudges 10 screen pixels of the page as shown.
    const shownWidth = 816 * Number(screen.getByTestId('sign-view').dataset.zoom);
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(Number(box.dataset.x)).toBeCloseTo(x - 10 / shownWidth, 3);
    const w = Number(box.dataset.w);
    await user.keyboard('-');
    expect(Number(box.dataset.w)).toBeCloseTo(w - 0.01);

    await user.click(signButton());
    expect(state.start).toHaveBeenCalledWith(
      expect.objectContaining({ file, signature: sig.blob, aspect: 0.25, pages: [1] }),
    );
    const { place } = state.start.mock.calls[0]?.[0] as { place: Record<string, number> };
    expect(place.x).toBeCloseTo(Number(box.dataset.x), 3);
    expect(place.y).toBeCloseTo(Number(box.dataset.y), 3);
    expect(place.w).toBeCloseTo(Number(box.dataset.w), 3);
  });

  it('can sign every page', async () => {
    const { user } = await setup();
    await typeName(user);
    await user.click(screen.getByRole('radio', { name: 'Every page' }));
    expect(screen.getByText('Signs all 3 pages in the same spot.', { exact: false })).toBeVisible();
    await user.click(signButton());
    expect(state.start.mock.calls[0]?.[0].pages).toEqual([0, 1, 2]);
  });

  it('shows the signing steps while it works', () => {
    state.job = { status: 'running', stage: 'working', progress: 0.5 };
    render(ui());
    expect(screen.getByTestId('step-announcer')).toHaveTextContent('Signing the pages');
  });

  it('says where it signed on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'lease-signed.pdf',
      pages: 3,
      signed: 3,
    };
    render(ui());
    expect(screen.getByText('Signed on all 3 pages, 2 KB.', { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Move the signature' })).toBeVisible();
  });
});

describe('SignTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <SignTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('types a signature and signs every page in Spanish', async () => {
    const user = await inLocale('es');
    const file = new File([new Uint8Array(64)], 'lease.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByTestId('file-input'), [file]);
    await screen.findByText('Página 1 de 3');
    expect(screen.getByText('Dibuja o escribe tu firma para empezar.')).toBeInTheDocument();
    expect(screen.getByText('Tu firma irá aquí')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tinta azul' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Escribir' }));
    await user.type(screen.getByLabelText('Tu nombre'), 'Alex Morgan');
    await screen.findByTestId('signature-box', undefined, { timeout: 2000 });
    await user.click(screen.getByRole('radio', { name: 'Todas' }));
    expect(
      screen.getByText('Firma las 3 páginas en el mismo sitio. lease.pdf queda como está.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Ampliación' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Tu firma en la página 1' })).toBeInTheDocument();
    expect(screen.getByText(/Las flechas mueven la firma 1 px/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Firmar PDF' }));
    expect(state.start.mock.calls[0]?.[0].pages).toEqual([0, 1, 2]);
  });

  it('says where it signed in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'lease-signed.pdf',
      pages: 3,
      signed: 2,
    };
    await inLocale('hi');
    expect(
      await screen.findByRole('heading', { name: 'आपकी साइन की हुई PDF तैयार है' }),
    ).toBeInTheDocument();
    expect(screen.getByText('3 में से 2 पेजों पर साइन, 2 KB।', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'साइन की जगह बदलें' })).toBeInTheDocument();
  });
});
