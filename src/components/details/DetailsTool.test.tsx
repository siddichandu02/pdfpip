import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { EMPTY_DETAILS, WIPED_EDITS } from '../../lib/pdf/doc-details';
import { getTool, type ToolInfo } from '../../tools';
import type { DetailsJob, ReadDetailsJob } from '../../workers/useDetailsJob';
import { DetailsTool } from './DetailsTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 3 })),
}));

const state = vi.hoisted(() => ({
  read: { status: 'idle' } as ReadDetailsJob,
  job: { status: 'idle' } as DetailsJob,
  start: vi.fn(),
  reset: vi.fn(),
  reread: vi.fn(),
}));
vi.mock('../../workers/useDetailsJob', () => ({
  useDetailsJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
  useReadDetails: (file?: File) => ({
    details: file ? state.read : { status: 'idle' },
    reread: state.reread,
  }),
}));

const tool = getTool('edit-metadata') as ToolInfo;
const ui = () => (
  <MemoryRouter>
    <MotionConfig reducedMotion="always">
      <DetailsTool tool={tool} />
    </MotionConfig>
  </MemoryRouter>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'plan.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  return { user, file, ...view };
}

beforeEach(() => {
  state.read = {
    status: 'done',
    ...EMPTY_DETAILS,
    title: 'Secret plan',
    author: 'Dana Reyes',
    keywords: ['budget'],
    creator: 'Writer 7',
    created: '2024-03-05T10:20:00.000Z',
    custom: [{ key: 'Company', value: 'Acme Ltd' }],
    hasXmp: true,
    pages: 2,
  };
  state.job = { status: 'idle' };
  state.start.mockReset();
});

describe('DetailsTool', () => {
  it('fills the form from what the file says', async () => {
    await setup();
    expect(screen.getByText(/Found 6 details/)).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveValue('Secret plan');
    expect(screen.getByLabelText('Author')).toHaveValue('Dana Reyes');
    expect(screen.getByRole('list', { name: 'Keywords added' })).toHaveTextContent('budget');
    expect(screen.getByTestId('xmp-note')).toBeVisible();
    // Saving still drops the hidden XMP copy, so it is a real change.
    expect(screen.getByRole('button', { name: 'Save the PDF' })).toBeEnabled();
    const folder = screen.getByTestId('folder-preview');
    expect(within(folder).getByText('Secret plan')).toBeVisible();
  });

  it('sends the edited title, keywords and what to keep', async () => {
    const { user, file } = await setup();
    const title = screen.getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Summer trip');
    expect(within(screen.getByTestId('folder-preview')).getByText('Summer trip')).toBeVisible();
    await user.type(screen.getByLabelText('Keywords'), 'Rome, Italy{Enter}');
    await user.click(screen.getByRole('button', { name: 'Remove keyword budget' }));
    await user.click(screen.getByRole('switch', { name: 'Keep apps that made it' }));
    await user.click(screen.getByRole('button', { name: 'Save the PDF' }));
    expect(state.start).toHaveBeenCalledWith(file, {
      title: 'Summer trip',
      author: 'Dana Reyes',
      subject: '',
      keywords: ['Rome', 'Italy'],
      keepApps: false,
      keepDates: true,
      keepCustom: true,
    });
  });

  it('removes everything with one button, and undo brings it back', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('button', { name: 'Remove all' }));
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(screen.getByTestId('folder-preview')).toHaveAttribute('data-wiped', 'true');
    expect(screen.getByText('no details at all')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Undo changes' }));
    expect(screen.getByLabelText('Title')).toHaveValue('Secret plan');
    await user.click(screen.getByRole('button', { name: 'Remove all' }));
    await user.click(screen.getByRole('button', { name: 'Save a clean copy' }));
    expect(state.start).toHaveBeenCalledWith(file, WIPED_EDITS);
  });

  it('says when the file is locked', async () => {
    state.read = {
      status: 'error',
      message: 'plan.pdf is password protected. Unlock it first, then try again.',
      fileName: 'plan.pdf',
    } as ReadDetailsJob;
    await setup();
    expect(screen.getAllByText(/password/i)[0]).toBeVisible();
    expect(screen.queryByLabelText('Title')).toBeNull();
  });

  it('shows the clean copy on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'plan-clean.pdf',
      kept: 0,
      wiped: true,
    };
    render(ui());
    expect(screen.getByText('Your clean copy is ready')).toBeVisible();
    expect(screen.getByText(/No title, author, apps or dates left inside/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change the details' })).toBeVisible();
  });
});

describe('DetailsTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <DetailsTool tool={tool} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('edits and wipes the details in Spanish', async () => {
    const user = await inLocale('es');
    const file = new File([new Uint8Array(64)], 'plan.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByTestId('file-input'), [file]);
    expect(screen.getByText(/Hay 6 datos que viajan con este archivo/)).toBeVisible();
    expect(screen.getByLabelText('Título')).toHaveValue('Secret plan');
    expect(screen.getByLabelText('Autor')).toHaveValue('Dana Reyes');
    expect(screen.getByRole('switch', { name: 'Conservar fechas' })).toBeChecked();
    expect(screen.getByText('Una entrada más')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Quitar la palabra clave budget' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Quitar todo' }));
    expect(screen.getByText(/La copia nueva no lleva/)).toHaveTextContent(
      'La copia nueva no lleva ningún dato.',
    );
    expect(screen.getByText('Sin datos')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Guardar una copia limpia' })).toBeEnabled();
  });

  it('says what the saved copy carries in Hindi', async () => {
    state.job = {
      status: 'done',
      name: 'plan.pdf',
      blob: new Blob(['x'.repeat(2048)]),
      wiped: false,
      kept: 3,
    } as DetailsJob;
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपकी नई जानकारी लग गई' })).toBeInTheDocument();
    expect(screen.getByText(/अंदर 3 जानकारियाँ, पेज जैसे थे वैसे।/)).toBeInTheDocument();
  });
});
