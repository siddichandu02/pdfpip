import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { CollageSettings } from '../../workers/collage-protocol';
import type { CollageJob } from '../../workers/useCollageJob';
import { CollageTool } from './CollageTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as CollageJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useCollageJob', () => ({
  useCollageJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the photo copies.
vi.mock('../image-mark/usePhotoCanvas', () => ({
  drawPhoto: async (f: File) => {
    if (f.name.startsWith('bad')) throw new Error('no');
    return Object.assign(document.createElement('canvas'), { width: 900, height: 600 });
  },
}));

const tool = getTool('collage') as ToolInfo;
const jpg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
const save = () => screen.getByRole('button', { name: 'Make the collage' });
const sent = () => state.start.mock.calls.at(-1) as [File[], CollageSettings];
const order = () =>
  screen.getAllByTestId('collage-frame').map((b) => b.getAttribute('aria-label')?.split(', ')[1]);

async function setup(...files: File[]) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <CollageTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), files);
  await screen.findByRole('heading', { name: 'Your collage' });
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('CollageTool', () => {
  it('asks for a second photo, then sends the plan for the chosen look', async () => {
    const user = await setup(jpg('a.jpg'));
    expect(save()).toBeDisabled();
    expect(screen.getByText(/at least one more photo/)).toBeInTheDocument();
    await user.upload(screen.getByTestId('file-input'), [jpg('b.jpg')]);
    await vi.waitFor(() => expect(save()).toBeEnabled());

    await user.click(screen.getByRole('radio', { name: 'Story 9:16' }));
    await user.click(screen.getByRole('radio', { name: 'Stacked' }));
    await user.click(screen.getByRole('radio', { name: 'Ink' }));
    await user.click(screen.getByRole('radio', { name: 'PNG' }));
    fireEvent.change(screen.getByLabelText('Spacing'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Corners'), { target: { value: '40' } });
    await user.click(save());
    const [files, s] = sent();
    expect(files.map((f) => f.name)).toEqual(['a.jpg', 'b.jpg']);
    expect(s).toMatchObject({ type: 'image/png', height: 3000 });
    expect(s.name).toMatch(/^collage-\d{4}-\d\d-\d\d\.png$/);
    expect(s.plan).toMatchObject({ radius: 40, ground: '#16142b', style: 'flat', width: 1000 });
    const [a, b] = s.plan.frames;
    expect(a).toMatchObject({ x: 0, y: 0, width: 1000 });
    expect(a?.height).toBeCloseTo(b?.height ?? 0);
  });

  it('moves, zooms and swaps photos from the keyboard, and can undo moves', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'), jpg('c.jpg'));
    await vi.waitFor(() => expect(save()).toBeEnabled());
    await user.click(screen.getByRole('radio', { name: 'Side by side' }));
    screen.getAllByTestId('collage-frame')[0]?.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}+');
    await user.click(screen.getByRole('button', { name: 'Swap with next' }));
    expect(order()).toEqual(['b.jpg', 'a.jpg', 'c.jpg']);
    await user.click(save());
    const { plan } = sent()[1];
    // The view goes with the photo to its new frame.
    expect(plan.views[0]).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(plan.views[1]?.x).toBeLessThan(0.5);
    expect(plan.views[1]?.zoom).toBeGreaterThan(1.1);

    await user.click(screen.getByRole('button', { name: 'Undo moves and sizes' }));
    await user.click(save());
    expect(sent()[1].plan.views[1]).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(screen.queryByRole('button', { name: 'Undo moves and sizes' })).toBeNull();
  });

  it('resizes neighbours at a gap with the arrow keys', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'));
    await vi.waitFor(() => expect(save()).toBeEnabled());
    await user.click(screen.getByRole('radio', { name: 'Side by side' }));
    const gap = screen.getByRole('separator');
    expect(gap).toHaveAttribute('aria-valuenow', '50');
    gap.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{Shift>}{ArrowRight}{/Shift}');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '64');
  });

  it('keeps room around printed photos and shuffles into a new order', async () => {
    const user = await setup(jpg('a.jpg'), jpg('b.jpg'), jpg('c.jpg'));
    await vi.waitFor(() => expect(save()).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Spacing'), { target: { value: '0' } });
    await user.click(screen.getByRole('radio', { name: 'Printed photos' }));
    expect(screen.queryByLabelText('Corners')).toBeNull();
    const before = order();
    await user.click(screen.getByRole('button', { name: 'Shuffle photos' }));
    expect(order()).not.toEqual(before);
    expect([...order()].sort()).toEqual(before);
    await user.click(save());
    expect(sent()[1].plan.frames[0]?.x).toBeGreaterThan(20);
  });

  it('names photos it cannot open and stops at twelve', async () => {
    const many = Array.from({ length: 14 }, (_, i) => jpg(`p${i}.jpg`));
    await setup(jpg('bad.jpg'), ...many);
    expect(await screen.findByText(/Left out bad.jpg/)).toBeInTheDocument();
    expect(await screen.findByText(/The last 2 are left out/)).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getAllByTestId('collage-frame')).toHaveLength(12));
  });
});

describe('CollageTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', ...files: File[]) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <CollageTool tool={tool} />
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

  it('sets up a collage in Spanish', async () => {
    const user = await inLocale('es', jpg('a.jpg'), jpg('bad1.jpg'), jpg('bad2.jpg'), jpg('b.jpg'));
    await screen.findByRole('heading', { name: 'Tu collage' });
    expect(
      await screen.findByText('Se dejaron fuera bad1.jpg y bad2.jpg: no se pudieron abrir.'),
    ).toBeVisible();
    const make = screen.getByRole('button', { name: 'Crear el collage' });
    await vi.waitFor(() => expect(make).toBeEnabled());
    expect(screen.getByText(/Arrastra una foto sobre otra/)).toBeVisible();

    await user.click(screen.getByRole('radio', { name: 'Historia 9:16' }));
    await user.click(screen.getByRole('radio', { name: 'Apiladas' }));
    expect(screen.getByText('(Apiladas)')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Tinta' }));
    expect(screen.getByText('(Tinta)')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Separación'), { target: { value: '0' } });
    expect(screen.getByText('Ninguna')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Esquinas'), { target: { value: '44' } });
    expect(screen.getByText('4,4 %')).toBeVisible();
    expect(screen.getByRole('separator', { name: 'Separación 1, arriba y abajo' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Foto 2, b.jpg' })).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Fotos impresas' }));
    expect(screen.queryByLabelText('Esquinas')).toBeNull();

    await user.click(make);
    expect(sent()[1].plan).toMatchObject({ ground: '#16142b', style: 'prints', width: 1000 });
  });

  it('names layouts and the photos left over in Hindi', async () => {
    const many = Array.from({ length: 13 }, (_, i) => jpg(`p${i}.jpg`));
    await inLocale('hi', ...many);
    await screen.findByRole('heading', { name: 'आपका कोलाज' });
    expect(
      await screen.findByText('एक कोलाज में 12 फ़ोटो आती हैं। आख़िरी फ़ोटो छोड़ दी गई।'),
    ).toBeVisible();
    expect(screen.getByRole('radio', { name: 'सबसे कम कटाई' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '3 पंक्तियां' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'बड़ी फ़ोटो बाईं ओर' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'फ़ोटो फेंटें' })).toBeEnabled();
  });

  it('shows the done card in Spanish, with the size note', () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'image/jpeg' }),
      name: 'collage.jpg',
      width: 3000,
      height: 3000,
      shrunk: true,
    };
    return inLocale('es').then(() => {
      expect(screen.getByRole('heading', { name: 'Tu collage está listo' })).toBeVisible();
      expect(
        screen.getByText(/3000 × 3000 píxeles, .*\. Es la imagen más grande que este navegador/),
      ).toBeVisible();
      expect(screen.getByRole('button', { name: 'Crear uno nuevo' })).toBeVisible();
      expect(screen.getByRole('img', { name: 'El collage terminado' })).toBeInTheDocument();
    });
  });
});
