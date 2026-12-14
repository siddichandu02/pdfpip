import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import type { FormField } from '../../lib/pdf/form-fields';
import { getTool, type ToolInfo } from '../../tools';
import type { FormJob, ScanFormJob } from '../../workers/useFormsJob';
import { FormTool } from './FormTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 2 })),
  openPdfPages: vi.fn(async () => ({
    count: 2,
    render: async () => null,
    size: async () => ({ width: 600, height: 800 }),
    close: () => {},
  })),
}));

const state = vi.hoisted(() => ({
  scan: { status: 'idle' } as ScanFormJob,
  job: { status: 'idle' } as FormJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useFormsJob', () => ({
  useFormsJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
  useScanForm: (file?: File) => ({
    scan: file ? state.scan : { status: 'idle' },
    rescan: vi.fn(),
  }),
}));

const field = (name: string, over: Partial<FormField> = {}): FormField => ({
  name,
  label: name,
  kind: 'text',
  value: '',
  options: [],
  boxes: [{ page: 1, x: 0.1, y: 0.1, w: 0.4, h: 0.03 }],
  readOnly: false,
  required: false,
  multiline: false,
  password: false,
  comb: false,
  maxLength: null,
  fontSize: 0,
  editable: false,
  multi: false,
  ...over,
});

const FIELDS = [
  field('Full name', { value: 'Old', required: true }),
  field('Agree', { kind: 'check', value: false }),
  field('Size', {
    kind: 'radio',
    options: ['S', 'L'],
    boxes: [
      { page: 1, x: 0.1, y: 0.3, w: 0.02, h: 0.015, option: 'S' },
      { page: 1, x: 0.2, y: 0.3, w: 0.02, h: 0.015, option: 'L' },
    ],
  }),
  field('State', {
    kind: 'select',
    options: ['Ohio', 'Texas'],
    boxes: [{ page: 2, x: 0.1, y: 0.1, w: 0.2, h: 0.03 }],
  }),
  field('Pets', {
    kind: 'list',
    multi: true,
    value: [],
    options: ['Cat', 'Dog', 'Fox'],
    boxes: [{ page: 2, x: 0.1, y: 0.3, w: 0.2, h: 0.1 }],
  }),
  field('Office', { readOnly: true, value: 'A-1' }),
];

const ready = (over: object = {}) =>
  ({
    status: 'done',
    fields: FIELDS,
    pages: 2,
    signatures: 0,
    signed: false,
    xfa: false,
    calculates: false,
    ...over,
  }) as ScanFormJob;

const tool = getTool('fill-form') as ToolInfo;
const ui = () => (
  <MemoryRouter>
    <MotionConfig reducedMotion="always">
      <FormTool tool={tool} />
    </MotionConfig>
  </MemoryRouter>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'lease.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  return { user, file, ...view };
}

beforeEach(() => {
  state.scan = ready();
  state.job = { status: 'idle' };
  state.start.mockReset();
});

describe('FormTool', () => {
  it('fills in on the page and sends only what changed', async () => {
    const { user, file } = await setup();
    const page = await screen.findByTestId('form-page');
    expect(screen.getByTestId('form-status')).toHaveTextContent('1 of 5 fields filled in.');
    const name = within(page).getByLabelText('Full name');
    await user.clear(name);
    await user.type(name, 'Ana');
    await user.click(within(page).getByLabelText('Agree'));
    await user.click(within(page).getByLabelText('Size: L'));
    expect(within(page).getByLabelText('Office')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await user.selectOptions(screen.getByLabelText('State'), 'Texas');
    await user.click(screen.getByLabelText('Fox'));
    await user.click(screen.getByLabelText('Cat'));
    expect(screen.getByRole('progressbar', { name: 'Fields filled in' })).toHaveAttribute(
      'aria-valuenow',
      '5',
    );
    await user.click(screen.getByRole('button', { name: 'Save the form' }));
    expect(state.start).toHaveBeenCalledWith(
      file,
      { 'Full name': 'Ana', Agree: true, Size: 'L', State: 'Texas', Pets: ['Cat', 'Fox'] },
      true,
    );
  });

  it('takes a radio answer back with a second click, and undoes', async () => {
    const { user } = await setup();
    const page = await screen.findByTestId('form-page');
    const large = within(page).getByLabelText('Size: L');
    await user.click(large);
    expect(large).toBeChecked();
    await user.click(large);
    expect(large).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Clear the form' }));
    expect(within(page).getByLabelText('Full name')).toHaveValue('');
    expect(screen.getByTestId('form-summary')).toHaveTextContent('1 required field is still empty');
    await user.click(screen.getByRole('button', { name: 'Undo changes' }));
    expect(within(page).getByLabelText('Full name')).toHaveValue('Old');
  });

  it('jumps to the next empty field, across pages', async () => {
    const { user } = await setup();
    await screen.findByTestId('form-page');
    const next = screen.getByRole('button', { name: 'Next empty field' });
    await user.click(next);
    expect(screen.getByLabelText('Agree')).toHaveFocus();
    await user.click(next);
    expect(screen.getByLabelText('Size: S')).toHaveFocus();
    await user.click(next);
    expect(screen.getByTestId('form-page')).toHaveAttribute('data-page', '2');
    expect(screen.getByLabelText('State')).toHaveFocus();
  });

  it('shows the same answers as a list', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByLabelText('As a list'));
    const list = screen.getByTestId('field-list');
    expect(within(list).getByRole('heading', { name: 'Page 2' })).toBeVisible();
    await user.type(within(list).getByLabelText(/Full name/), ' Man');
    await user.click(within(list).getByLabelText('S'));
    await user.click(screen.getByLabelText('Keep it fillable'));
    await user.click(screen.getByRole('button', { name: 'Save the form' }));
    expect(state.start).toHaveBeenCalledWith(file, { 'Full name': 'Old Man', Size: 'S' }, false);
  });

  it('waits for a change unless the form is being flattened', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByLabelText('Keep it fillable'));
    expect(screen.getByRole('button', { name: 'Save the form' })).toBeDisabled();
    await user.click(screen.getByLabelText('Lock the answers in'));
    await user.click(screen.getByRole('button', { name: 'Flatten the form' }));
    expect(state.start).toHaveBeenCalledWith(file, {}, true);
  });

  it('stops letters the font cannot write', async () => {
    const { user } = await setup();
    const page = await screen.findByTestId('form-page');
    await user.type(within(page).getByLabelText('Full name'), 'Я');
    expect(screen.getByTestId('form-summary')).toHaveTextContent(/can’t write: Я/);
    expect(screen.getByRole('button', { name: 'Save the form' })).toBeDisabled();
  });

  it('explains PDFs without fields, Adobe-only forms and locked files', async () => {
    state.scan = ready({ fields: [] });
    const { rerender } = await setup();
    expect(screen.getByRole('heading', { name: 'No fields to fill in' })).toBeVisible();
    state.scan = ready({ fields: [], xfa: true });
    rerender(ui());
    expect(screen.getByRole('heading', { name: /only works in Adobe Reader/ })).toBeVisible();
    state.scan = {
      status: 'error',
      message: 'lease.pdf is password protected. Unlock it first, then try again.',
    } as ScanFormJob;
    rerender(ui());
    expect(screen.getByRole('heading', { name: 'This PDF has a password' })).toBeVisible();
  });

  it('mentions signatures and totals', async () => {
    state.scan = ready({ signatures: 1, calculates: true });
    const { rerender } = await setup();
    expect(screen.getByTestId('note-sign')).toBeVisible();
    expect(screen.getByTestId('note-sums')).toBeVisible();
    state.scan = ready({ signatures: 1, signed: true });
    rerender(ui());
    expect(screen.getByTestId('note-signed')).toBeVisible();
  });

  it('says on the done card whether it can still be changed', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'lease-filled.pdf',
      changed: 2,
      flattened: true,
    };
    render(ui());
    expect(screen.getByText('Your filled form is ready')).toBeVisible();
    expect(screen.getByText(/now part of the page/)).toBeVisible();
  });
});

describe('FormTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <FormTool tool={tool} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>,
    );
    return user;
  }
  const lease = () => new File([new Uint8Array(64)], 'lease.pdf', { type: 'application/pdf' });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('fills in as a list in Spanish', async () => {
    state.scan = ready({ signatures: 1 });
    const user = await inLocale('es');
    await user.upload(screen.getByTestId('file-input'), [lease()]);
    expect(await screen.findByTestId('form-status')).toHaveTextContent('1 de 5 campos rellenados.');
    expect(screen.getByRole('link', { name: 'Firmar PDF' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Como lista' }));
    expect(screen.getByRole('region', { name: 'Página 2' })).toBeInTheDocument();
    expect(screen.getByText('(obligatorio)')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Elige una opción' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aplanar el formulario' })).toBeEnabled();
    await user.click(screen.getByRole('radio', { name: 'Dejarlo rellenable' }));
    expect(screen.getByTestId('form-summary')).toHaveTextContent(
      'Rellena un campo para guardar una copia nueva.',
    );
    await user.click(screen.getByLabelText(/^Agree/));
    expect(screen.getByTestId('form-summary')).toHaveTextContent(
      '1 respuesta va a una copia nueva.',
    );
    expect(screen.getByRole('button', { name: 'Guardar el formulario' })).toBeEnabled();
  });

  it('says when there is nothing to fill in, in Hindi', async () => {
    state.scan = ready({ fields: [] });
    const user = await inLocale('hi');
    await user.upload(screen.getByTestId('file-input'), [lease()]);
    expect(
      await screen.findByRole('heading', { name: 'भरने के लिए कोई फ़ील्ड नहीं' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'PDF पर साइन' })).toBeInTheDocument();
  });

  it('hands back the filled form in Hindi', async () => {
    state.job = {
      status: 'done',
      name: 'lease-filled.pdf',
      blob: new Blob(['x'.repeat(2048)]),
      changed: 2,
      flattened: true,
    } as FormJob;
    render(
      <I18nProvider initial="hi">
        <MemoryRouter>
          <FormTool tool={tool} />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(screen.getByRole('heading', { name: 'आपका भरा हुआ फ़ॉर्म तैयार है' })).toBeInTheDocument();
    expect(screen.getByText(/जवाब अब पेज का हिस्सा हैं।/)).toBeInTheDocument();
  });
});
