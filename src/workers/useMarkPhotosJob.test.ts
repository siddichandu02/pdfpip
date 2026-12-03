import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { defaultPhotoMark } from '../lib/image/photo-mark';
import type { MarkPhotosReply } from './mark-photos-protocol';
import { useMarkPhotosJob } from './useMarkPhotosJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<MarkPhotosReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
}

const settings = {
  mark: defaultPhotoMark(2026),
  art: { light: new Blob(['l']), dark: new Blob(['d']) },
};
const jpg = new File(['x'], 'a.jpg', { type: 'image/jpeg' });

describe('useMarkPhotosJob', () => {
  it('sends the photos with the drawn mark and ends with a blob', async () => {
    const workers: FakeWorker[] = [];
    const make = () => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    };
    const { result } = renderHook(() => useMarkPhotosJob(make));
    await act(() => result.current.start([jpg], settings));
    expect(workers[0]?.posted).toEqual([{ files: [jpg], settings }]);

    const reply = (data: MarkPhotosReply) =>
      act(() => workers[0]?.onmessage?.({ data } as MessageEvent<MarkPhotosReply>));
    reply({ type: 'progress', stage: 'working', progress: 0.5 });
    expect(result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });
    reply({
      type: 'done',
      bytes: new Uint8Array([1]),
      name: 'a-watermarked.jpg',
      mime: 'image/jpeg',
      items: [{ name: 'a-watermarked.jpg', before: 1, after: 1 }],
      skipped: [],
    });
    const { job } = result.current;
    expect(job.status).toBe('done');
    if (job.status === 'done') expect(job.blob.type).toBe('image/jpeg');
  });

  it('reports a failure in plain words', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useMarkPhotosJob(() => worker as unknown as Worker));
    await act(() => result.current.start([jpg], settings));
    act(() =>
      worker.onmessage?.({
        data: { type: 'error', message: 'a.jpg could not be watermarked.', fileName: 'a.jpg' },
      } as MessageEvent<MarkPhotosReply>),
    );
    expect(result.current.job).toMatchObject({ status: 'error', fileName: 'a.jpg' });
  });
});
