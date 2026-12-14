import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { DEFAULT_NUMBER_OPTIONS, stampWords } from '../../lib/pdf/number-format';
import { getTool, type ToolInfo } from '../../tools';
import type { NumbersJob } from '../../workers/useNumbersJob';
import { NumbersTool } from './NumbersTool';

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
  job: { status: 'idle' } as NumbersJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useNumbersJob', () => ({
  useNumbersJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('page-numbers') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <NumbersTool tool={tool} />
  </MotionConfig>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'thesis.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  await screen.findByTestId('number-preview');
  return { user, file, ...view };
}

const save = () => screen.getByRole('button', { name: 'Add page numbers' });
const label = () => screen.queryByTestId('preview-label');

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:numbers');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('NumbersTool', () => {
  it('shows the number on a live preview of the page', async () => {
    await setup();
    expect(screen.getByText('4 pages, numbered 1 to 4.')).toBeVisible();
    expect(label()).toHaveTextContent('1');
    expect(save()).toBeEnabled();
  });

  it('changes style, start and corner, and the preview follows', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('radio', { name: 'Page 1 of 4' }));
    expect(label()).toHaveTextContent('Page 1 of 4');

    const start = screen.getByRole('spinbutton', { name: 'Start at' });
    await user.click(screen.getByRole('button', { name: 'One more' }));
    expect(start).toHaveValue(2);
    expect(label()).toHaveTextContent('Page 2 of 5');

    await user.click(screen.getByRole('radio', { name: 'Top right' }));
    expect(label()).toHaveAttribute('data-position', 'top-right');
    expect(screen.getByRole('radio', { name: 'Top right' })).toBeChecked();
  });

  it('leaves the cover clean and previews other pages', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('switch', { name: 'Leave the first page clean' }));
    expect(label()).toBeNull();
    expect(screen.getByText('No number on this page')).toBeVisible();
    expect(
      screen.getByText('4 pages. The first page stays clean, the rest are numbered 1 to 3.'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Page 3, shows 2' }));
    expect(label()).toHaveTextContent('2');
  });

  it('sends the options to the worker', async () => {
    const { user, file } = await setup();
    const sizes = screen.getByRole('group', { name: 'Size' });
    await user.click(within(sizes).getByRole('radio', { name: 'Large' }));
    await user.click(screen.getByRole('radio', { name: 'i' }));
    await user.click(save());
    expect(state.start).toHaveBeenCalledWith({
      file,
      options: {
        ...DEFAULT_NUMBER_OPTIONS,
        size: 'large',
        style: 'roman',
        words: stampWords('en'),
      },
    });
  });

  it('shows the range on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'thesis-numbered.pdf',
      pages: 4,
      numbered: 3,
      first: '1',
      last: '3',
    };
    render(ui());
    expect(screen.getByText('4 pages, numbered 1 to 3, 2 KB.', { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change the numbers' })).toBeVisible();
  });
});

describe('NumbersTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <NumbersTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('picks the corner, size and cover page in Spanish', async () => {
    const user = await inLocale('es');
    const file = new File([new Uint8Array(64)], 'thesis.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByTestId('file-input'), [file]);
    await screen.findByTestId('number-preview');
    expect(screen.getByText('4 páginas, numeradas del 1 al 4.')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Arriba a la derecha' }));
    expect(screen.getByText('Arriba a la derecha', { selector: 'p' })).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Grande' }));
    await user.click(screen.getByRole('switch', { name: 'Dejar limpia la primera página' }));
    expect(screen.getByText(/La primera página queda limpia/)).toHaveTextContent(
      'numeran del 1 al 3',
    );
    expect(screen.getByRole('button', { name: 'Página 1, sin número' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Página 1 de 3' }));
    expect(
      screen.getByRole('button', { name: 'Página 2, muestra Página 1 de 3' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Añadir números de página' })).toBeEnabled();
  });

  it('says what got numbered in Hindi', async () => {
    state.job = {
      status: 'done',
      name: 'thesis-numbered.pdf',
      blob: new Blob(['x'.repeat(2048)]),
      pages: 4,
      numbered: 3,
      first: '1',
      last: '3',
    } as NumbersJob;
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपके पेजों पर नंबर लग गए' })).toBeInTheDocument();
    expect(screen.getByText(/4 पेज, नंबर 1 से 3 तक/)).toBeInTheDocument();
  });
});
