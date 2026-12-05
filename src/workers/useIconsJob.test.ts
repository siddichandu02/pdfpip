import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IconsReply, IconsSettings } from './icons-protocol';
import { useIconsJob } from './useIconsJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<IconsReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
}

const settings: IconsSettings = {
  look: { fit: 'contain', padding: 0.1, ground: { kind: 'clear' }, corners: 0 },
  site: { name: 'Moon bakery', themeColor: '#4cc9f0' },
  name: 'moon-icons.zip',
};
const png = new File(['x'], 'moon.png', { type: 'image/png' });

describe('useIconsJob', () => {
  it('sends the look and ends with a zip and the big icon', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useIconsJob(() => worker as unknown as Worker));
    await act(() => result.current.start([png], settings));
    expect(worker.posted).toEqual([{ files: [png], settings }]);
    const reply = (data: IconsReply) =>
      act(() => worker.onmessage?.({ data } as MessageEvent<IconsReply>));
    reply({ type: 'progress', stage: 'working', progress: 0.5 });
    expect(result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });
    reply({
      type: 'done',
      bytes: new Uint8Array([1, 2]),
      preview: new Uint8Array([3]),
      name: 'moon-icons.zip',
      files: ['favicon.ico', 'site.webmanifest'],
    });
    const { job } = result.current;
    expect(job.status).toBe('done');
    if (job.status === 'done') {
      expect(job.blob.type).toBe('application/zip');
      expect(job.preview.type).toBe('image/png');
      expect(job.files).toHaveLength(2);
    }
  });

  it('names the picture that could not be opened', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useIconsJob(() => worker as unknown as Worker));
    await act(() => result.current.start([png], settings));
    act(() =>
      worker.onmessage?.({
        data: { type: 'error', message: 'moon.png could not be opened.', fileName: 'moon.png' },
      } as MessageEvent<IconsReply>),
    );
    expect(result.current.job).toMatchObject({ status: 'error', fileName: 'moon.png' });
  });
});
