import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import type { RedactBox } from '../../lib/pdf/redact-boxes';
import { getTool, type ToolInfo } from '../../tools';
import type { RedactJob } from '../../workers/useRedactJob';
import { RedactTool } from './RedactTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 2 })),
  openPdfPages: vi.fn(async () => ({
    count: 2,
    render: async () => null,
    size: async () => ({ width: 600, height: 800 }),
    text: async (n: number) => ({
      width: 600,
      height: 800,
      runs: [{ text: `Ana page ${n} ana`, x: 60, y: 80, angle: 0, width: 160, size: 12 }],
    }),
    close: () => {},
  })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as RedactJob,
  start: vi.fn<(file: File, boxes: RedactBox[]) => void>(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useRedactJob', () => ({
  useRedactJob: () => ({ job: state.job, clock: null, start: state.start, reset: state.reset }),
}));

const ui = () => (
  <MemoryRouter>
    <MotionConfig reducedMotion="always">
      <RedactTool tool={getTool('redact') as ToolInfo} />
    </MotionConfig>
  </MemoryRouter>
);

async function open() {
  const user = userEvent.setup();
  render(ui());
  await user.upload(
    screen.getByTestId('file-input'),
    new File(['%PDF'], 'lease.pdf', { type: 'application/pdf' }),
  );
  const sheet = await screen.findByTestId('redact-page');
  sheet.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
  return { user, sheet };
}

/** jsdom has no PointerEvent, so plain mouse events with pointer names stand in. */
function pointer(el: Element, type: string, x: number, y: number) {
  const e = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
  Object.assign(e, { isPrimary: true, pointerId: 1 });
  Object.defineProperty(e, 'isPrimary', { value: true });
  fireEvent(el, e);
}
function dragOver(el: Element, from: [number, number], to: [number, number]) {
  pointer(el, 'pointerdown', ...from);
  pointer(el, 'pointermove', ...to);
  pointer(el, 'pointerup', ...to);
}

const saved = () => state.start.mock.calls[0]?.[1] ?? [];

describe('RedactTool', () => {
  beforeEach(() => {
    state.job = { status: 'idle' };
    state.start.mockClear();
  });

  it('draws, moves and resizes boxes with the mouse', async () => {
    const { user, sheet } = await open();
    const save = screen.getByRole('button', { name: 'Redact for good' });
    expect(save).toBeDisabled();
    // A click is not a box.
    dragOver(sheet, [5, 5], [5, 5]);
    expect(save).toBeDisabled();

    dragOver(sheet, [60, 40], [20, 30]);
    const box = screen.getByRole('button', { name: 'Black box 1 on page 1' });
    expect(box).toHaveAttribute('aria-pressed', 'true');
    dragOver(box, [30, 35], [40, 45]);
    const corner = box.querySelector('[data-corner="se"]') as Element;
    dragOver(corner, [70, 50], [80, 60]);
    await user.click(save);
    const [b] = saved();
    expect(b).toMatchObject({ page: 1 });
    expect([b?.x, b?.y, b?.w, b?.h].map((v) => Math.round((v ?? 0) * 100))).toEqual([
      30, 40, 50, 20,
    ]);
  });

  it('does everything from the keyboard, and undoes it', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Add a box' }));
    const box = screen.getByRole('button', { name: 'Black box 1 on page 1' });
    box.focus();
    const left = () => parseFloat(box.style.left);
    const before = left();
    await user.keyboard('{ArrowRight}');
    expect(left()).toBeGreaterThan(before);
    const wide = parseFloat(box.style.width);
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(parseFloat(box.style.width)).toBeGreaterThan(wide);
    await user.keyboard('{Delete}');
    expect(screen.getByRole('button', { name: 'Redact for good' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add a box' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Black box 1 on page 1' })).toBeInTheDocument();
  });

  it('covers a word everywhere and says when there is nothing to find', async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText('Cover a word everywhere'), 'ANA{Enter}');
    expect(await screen.findByText(/in 4 places on 2 pages/)).toBeInTheDocument();
    expect(screen.getByTestId('redact-summary')).toHaveTextContent('4 boxes on 2 pages.');
    // The same search again adds nothing.
    await user.click(screen.getByRole('button', { name: 'Find and cover' }));
    expect(screen.getByTestId('redact-summary')).toHaveTextContent('4 boxes on 2 pages.');
    await user.click(screen.getByRole('button', { name: 'Go to page 2, 2 boxes' }));
    expect(screen.getByTestId('redact-page')).toHaveAttribute('data-page', '2');

    await user.clear(screen.getByLabelText('Cover a word everywhere'));
    await user.type(screen.getByLabelText('Cover a word everywhere'), 'zebra{Enter}');
    expect(await screen.findByText(/not in this PDF’s text/)).toBeInTheDocument();
  });

  it('repeats a box on every page and covers whole pages', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Add a box' }));
    await user.click(screen.getByRole('button', { name: 'On every page' }));
    expect(screen.getByTestId('redact-summary')).toHaveTextContent('2 boxes on 2 pages.');
    await user.click(screen.getByRole('button', { name: 'Cover page' }));
    expect(screen.getByRole('button', { name: 'Cover page' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove all boxes' }));
    expect(screen.getByTestId('redact-summary')).toHaveTextContent('Draw a box to get started.');
  });

  it('warns before saving and sums up after', async () => {
    const { user } = await open();
    expect(screen.getByText('Covered pages become pictures')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Look under' }));
    state.job = {
      status: 'done',
      blob: new Blob(['x']),
      name: 'lease-redacted.pdf',
      pages: [1],
      boxes: 2,
    };
    await user.click(screen.getByRole('button', { name: 'Add a box' }));
    expect(
      await screen.findByText(/2 boxes on 1 page. What was underneath is deleted/),
    ).toBeInTheDocument();
  });
});

describe('RedactTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <RedactTool tool={getTool('redact') as ToolInfo} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>,
    );
    return user;
  }

  beforeEach(() => {
    state.job = { status: 'idle' };
    state.start.mockClear();
  });
  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('finds, covers and sums up in Spanish', async () => {
    const user = await inLocale('es');
    await user.upload(
      screen.getByTestId('file-input'),
      new File(['%PDF'], 'lease.pdf', { type: 'application/pdf' }),
    );
    await screen.findByTestId('redact-page');
    expect(screen.getByRole('heading', { name: 'Tacha la página' })).toBeInTheDocument();
    expect(screen.getByTestId('redact-summary')).toHaveTextContent(
      'Dibuja un recuadro para empezar.',
    );
    await user.type(screen.getByLabelText('Tapar una palabra en todo el PDF'), 'ANA{Enter}');
    expect(await screen.findByText(/en 4 sitios de 2 páginas/)).toBeInTheDocument();
    expect(screen.getByTestId('redact-summary')).toHaveTextContent('4 recuadros en 2 páginas.');
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ir a la página 2, 2 recuadros' }));
    expect(
      screen.getByRole('button', { name: 'Recuadro negro 1 en la página 2' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar todos los recuadros' }));
    await user.click(screen.getByRole('button', { name: 'Añadir un recuadro' }));
    expect(screen.getByTestId('redact-summary')).toHaveTextContent(
      '1 recuadro en 1 página. El resto (1 página) se verá igual que antes.',
    );
    expect(screen.getByRole('button', { name: 'Tachar para siempre' })).toBeEnabled();
  });

  it('says what was covered in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x']),
      name: 'lease-redacted.pdf',
      pages: [1, 2],
      boxes: 3,
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपकी छिपाई हुई PDF तैयार है' })).toBeInTheDocument();
    expect(screen.getByText(/2 पेज पर 3 बॉक्स। नीचे जो था वह मिटा दिया गया है/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'बॉक्स बदलें' })).toBeInTheDocument();
  });
});
