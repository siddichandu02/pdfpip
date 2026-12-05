import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTool, type ToolInfo } from '../../tools';
import type { BeautifySettings } from '../../workers/beautify-protocol';
import type { BeautifyJob } from '../../workers/useBeautifyJob';
import { ShotTool } from './ShotTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as BeautifyJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useBeautifyJob', () => ({
  useBeautifyJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the opened screenshot.
vi.mock('./useShot', async (real) => {
  const mod = await real<typeof import('./useShot')>();
  const { useEffect, useState } = await import('react');
  return {
    ...mod,
    useShot: (file: File | undefined) => {
      const [ready, setReady] = useState(false);
      useEffect(() => setReady(Boolean(file)), [file]);
      if (!file) return { status: 'none' };
      if (file.name.startsWith('bad')) return { status: 'failed', file };
      if (!ready) return { status: 'opening', file };
      const tall = file.name.includes('phone');
      return {
        status: 'open',
        file,
        shot: {
          width: tall ? 1170 : 1600,
          height: tall ? 2532 : 1000,
          canvas: document.createElement('canvas'),
        },
      };
    },
  };
});

const tool = getTool('screenshot') as ToolInfo;
const png = (name: string) => new File(['x'], name, { type: 'image/png' });
const save = () => screen.getByRole('button', { name: 'Save framed screenshot' });
const sent = () => state.start.mock.calls.at(-1) as [File[], BeautifySettings];

async function setup(file: File) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <ShotTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), file);
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('ShotTool', () => {
  it('starts a wide screenshot in a browser frame and sends the chosen look', async () => {
    const user = await setup(png('Screen Shot.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    expect(screen.getByRole('radio', { name: 'Light browser window' })).toBeChecked();
    expect(screen.getByRole('img', { name: /light browser window on a dusk/i })).toBeVisible();

    await user.type(screen.getByLabelText(/address bar/i), 'pdfpip.app');
    await user.click(screen.getByRole('radio', { name: 'Lagoon' }));
    await user.click(screen.getByRole('radio', { name: 'Wide 16:9' }));
    await user.click(screen.getByRole('radio', { name: 'Double' }));
    expect(screen.getByText(/× .* pixels/)).toHaveTextContent(/^\d+ × \d+ pixels$/);
    await user.click(save());

    const [files, settings] = sent();
    expect(files[0]?.name).toBe('Screen Shot.png');
    expect(settings).toMatchObject({
      scale: 2,
      type: 'image/png',
      name: 'Screen Shot-framed.png',
      look: {
        frame: 'browser',
        address: 'pdfpip.app',
        ground: { kind: 'mesh', id: 'lagoon' },
        shape: 'wide',
      },
    });
  });

  it('puts a tall screenshot in a phone and hides the address bar', async () => {
    await setup(png('phone.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    expect(screen.getByRole('radio', { name: 'Phone' })).toBeChecked();
    expect(screen.queryByLabelText(/address bar/i)).toBeNull();
  });

  it('saves a see-through background as PNG even when JPG was picked', async () => {
    const user = await setup(png('a.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    await user.click(screen.getByRole('radio', { name: 'JPG' }));
    await user.click(screen.getByRole('radio', { name: 'See-through' }));
    expect(screen.getByText('A see-through background needs PNG.')).toBeVisible();
    await user.click(save());
    expect(sent()[1]).toMatchObject({ type: 'image/png', name: 'a-framed.png' });
    await user.click(screen.getByRole('radio', { name: 'White' }));
    await user.click(save());
    expect(sent()[1]).toMatchObject({ type: 'image/jpeg', name: 'a-framed.jpg' });
  });

  it('says so when the screenshot cannot be opened', async () => {
    await setup(png('bad.png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('bad.png could not be opened');
  });

  it('shows the finished picture with a download', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'image/png' }),
      name: 'a-framed.png',
      width: 1920,
      height: 1200,
      shrunk: false,
    };
    render(
      <MotionConfig reducedMotion="always">
        <ShotTool tool={tool} />
      </MotionConfig>,
    );
    expect(screen.getByRole('heading', { name: 'Your screenshot is framed' })).toBeVisible();
    expect(screen.getByText(/1920 × 1200 pixels/)).toBeVisible();
    expect(screen.getByRole('img', { name: 'The framed screenshot' })).toBeVisible();
  });
});
