import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GifReply, GifSettings } from './gif-protocol';
import { useGifJob } from './useGifJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<GifReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
}

const settings: GifSettings = {
  look: {
    delay: 300,
    loop: 'forever',
    bounce: false,
    holdLast: true,
    size: 'medium',
    fit: 'fit',
    ground: '#ffffff',
    smooth: true,
  },
  width: 480,
  height: 360,
  name: 'beach.gif',
};
const photos = ['a.jpg', 'b.jpg'].map((n) => new File(['x'], n, { type: 'image/jpeg' }));

describe('useGifJob', () => {
  it('sends the photos in order and ends with a GIF', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useGifJob(() => worker as unknown as Worker));
    await act(() => result.current.start(photos, settings));
    expect(worker.posted).toEqual([{ files: photos, settings }]);
    const reply = (data: GifReply) =>
      act(() => worker.onmessage?.({ data } as MessageEvent<GifReply>));
    reply({ type: 'progress', stage: 'working', progress: 0.5 });
    expect(result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });
    reply({
      type: 'done',
      bytes: new Uint8Array([71, 73, 70]),
      name: 'beach.gif',
      width: 480,
      height: 360,
      frames: 2,
      duration: 1200,
    });
    const { job } = result.current;
    expect(job.status).toBe('done');
    if (job.status === 'done') {
      expect(job.blob.type).toBe('image/gif');
      expect(job).toMatchObject({ frames: 2, duration: 1200, name: 'beach.gif' });
    }
  });

  it('names the photo that could not be opened', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useGifJob(() => worker as unknown as Worker));
    await act(() => result.current.start(photos, settings));
    act(() =>
      worker.onmessage?.({
        data: { type: 'error', message: 'b.jpg could not be opened.', fileName: 'b.jpg' },
      } as MessageEvent<GifReply>),
    );
    expect(result.current.job).toMatchObject({ status: 'error', fileName: 'b.jpg' });
  });
});
