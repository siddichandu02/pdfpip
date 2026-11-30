import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTool, type ToolInfo } from '../../tools';
import type { OrganizeJob } from '../../workers/useOrganizeJob';
import { OrganizeTool } from './OrganizeTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 2 })),
  openPdfPages: vi.fn(async (f: File) => ({
    count: f.name.startsWith('b') ? 1 : 2,
    render: vi.fn(async () => null),
    close: vi.fn(),
  })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as OrganizeJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useOrganizeJob', () => ({
  useOrganizeJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('organize') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <OrganizeTool tool={tool} />
  </MotionConfig>
);
const pdf = (name: string) => new File([new Uint8Array(64)], name, { type: 'application/pdf' });

async function setup(names = ['a.pdf']) {
  const user = userEvent.setup();
  const view = render(ui());
  await user.upload(screen.getByTestId('file-input'), names.map(pdf));
  await screen.findAllByTestId('board-tile');
  return { user, ...view };
}

const sources = () => screen.getAllByTestId('board-tile').map((t) => t.dataset.source);
const save = () => screen.getByRole('button', { name: 'Save PDF' });

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:organize');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('OrganizeTool', () => {
  it('waits for a change on one file before saving', async () => {
    const { user } = await setup();
    expect(sources()).toEqual(['A1', 'A2']);
    expect(save()).toBeDisabled();
    expect(screen.getByText('Move, copy or add a page to begin.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add a blank page' }));
    expect(sources()).toEqual(['A1', 'A2', 'blank']);
    expect(save()).toBeEnabled();
    expect(screen.getByText(/The new PDF has 3 pages, 1 of them blank/)).toBeVisible();
  });

  it('lays out pages of every file with a letter each and saves the plan', async () => {
    const { user } = await setup(['a.pdf', 'b.pdf']);
    expect(sources()).toEqual(['A1', 'A2', 'B1']);
    // Two files already make a new PDF, even before anything moves.
    expect(save()).toBeEnabled();
    screen.getAllByTestId('board-tile')[2]?.focus();
    await user.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}');
    expect(sources()).toEqual(['B1', 'A1', 'A2']);
    await user.click(save());
    expect(state.start).toHaveBeenCalledWith({
      files: [
        expect.objectContaining({ name: 'a.pdf' }),
        expect.objectContaining({ name: 'b.pdf' }),
      ],
      slots: [
        { kind: 'page', file: 1, page: 0, turns: 0 },
        { kind: 'page', file: 0, page: 0, turns: 0 },
        { kind: 'page', file: 0, page: 1, turns: 0 },
      ],
    });
  });

  it('copies, turns and removes with keys, and undoes with Ctrl+Z', async () => {
    const { user } = await setup();
    screen.getAllByTestId('board-tile')[0]?.focus();
    await user.keyboard('d');
    expect(sources()).toEqual(['A1', 'A1', 'A2']);
    expect(screen.getAllByTestId('board-tile')[1]).toHaveFocus();
    await user.keyboard('r');
    expect(screen.getAllByTestId('board-tile')[1]).toHaveAttribute('data-angle', '90');
    await user.keyboard('{Delete}');
    expect(sources()).toEqual(['A1', 'A2']);
    await user.keyboard('{Control>}z{/Control}');
    expect(sources()).toEqual(['A1', 'A1', 'A2']);
    await user.click(screen.getByRole('button', { name: 'Start over' }));
    expect(sources()).toEqual(['A1', 'A2']);
  });

  it('never removes the last page', async () => {
    const { user } = await setup(['b.pdf']);
    screen.getAllByTestId('board-tile')[0]?.focus();
    await user.keyboard('{Delete}');
    expect(sources()).toEqual(['A1']);
  });

  it('drops the pages of a removed file', async () => {
    const { user } = await setup(['a.pdf', 'b.pdf']);
    await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }));
    expect(await screen.findByText(/Move, copy or add a page/)).toBeVisible();
    expect(sources()).toEqual(['A1']);
  });

  it('shows the done card with the blank count', () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'application/pdf' }),
      name: 'a-organized.pdf',
      pages: 4,
      blanks: 1,
    };
    render(ui());
    expect(screen.getByText(/^4 pages, 1 blank, /)).toBeInTheDocument();
  });
});
