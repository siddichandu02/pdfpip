import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PaletteReply, PaletteSettings } from './palette-protocol';
import { usePaletteJob } from './usePaletteJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<PaletteReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
}

const settings: PaletteSettings = {
  swatches: [{ hex: '#14837b', rgb: [20, 131, 123], share: 1, name: 'teal', spot: null }],
  name: 'sunset-palette.zip',
};
const jpg = new File(['x'], 'sunset.jpg', { type: 'image/jpeg' });

describe('usePaletteJob', () => {
  it('sends the palette and ends with a zip and the card', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => usePaletteJob(() => worker as unknown as Worker));
    await act(() => result.current.start([jpg], settings));
    expect(worker.posted).toEqual([{ files: [jpg], settings }]);
    const reply = (data: PaletteReply) =>
      act(() => worker.onmessage?.({ data } as MessageEvent<PaletteReply>));
    reply({ type: 'progress', stage: 'working', progress: 0.4 });
    expect(result.current.job).toMatchObject({ stage: 'working', progress: 0.4 });
    reply({
      type: 'done',
      bytes: new Uint8Array([1, 2]),
      card: new Uint8Array([3]),
      name: 'sunset-palette.zip',
      files: ['palette-card.png', 'palette.css'],
    });
    const { job } = result.current;
    expect(job.status).toBe('done');
    if (job.status === 'done') {
      expect(job.blob.type).toBe('application/zip');
      expect(job.card.type).toBe('image/png');
      expect(job.files).toHaveLength(2);
    }
  });

  it('names the photo that could not be opened', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => usePaletteJob(() => worker as unknown as Worker));
    await act(() => result.current.start([jpg], settings));
    act(() =>
      worker.onmessage?.({
        data: { type: 'error', message: 'sunset.jpg could not be opened.', fileName: 'sunset.jpg' },
      } as MessageEvent<PaletteReply>),
    );
    expect(result.current.job).toMatchObject({ status: 'error', fileName: 'sunset.jpg' });
  });
});
