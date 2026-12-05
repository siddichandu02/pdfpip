import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BeautifyReply, BeautifySettings } from './beautify-protocol';
import { useBeautifyJob } from './useBeautifyJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<BeautifyReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
}

const settings: BeautifySettings = {
  look: {
    ground: { kind: 'mesh', id: 'dusk' },
    padding: 0.1,
    radius: 0.02,
    shadow: 0.5,
    frame: 'browser',
    address: 'example.com',
    shape: 'auto',
  },
  scale: 2,
  type: 'image/png',
  name: 'shot-framed.png',
};
const png = new File(['x'], 'shot.png', { type: 'image/png' });

describe('useBeautifyJob', () => {
  it('sends the screenshot with the look and ends with a picture', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useBeautifyJob(() => worker as unknown as Worker));
    await act(() => result.current.start([png], settings));
    expect(worker.posted).toEqual([{ files: [png], settings }]);
    const reply = (data: BeautifyReply) =>
      act(() => worker.onmessage?.({ data } as MessageEvent<BeautifyReply>));
    reply({ type: 'progress', stage: 'working', progress: 0.35 });
    expect(result.current.job).toMatchObject({ stage: 'working', progress: 0.35 });
    reply({
      type: 'done',
      bytes: new Uint8Array([1, 2]),
      mime: 'image/png',
      name: 'shot-framed.png',
      width: 2400,
      height: 1400,
      shrunk: false,
    });
    const { job } = result.current;
    expect(job.status).toBe('done');
    if (job.status === 'done') {
      expect(job.blob.type).toBe('image/png');
      expect(job.width).toBe(2400);
    }
  });

  it('names the screenshot that could not be opened', async () => {
    const worker = new FakeWorker();
    const { result } = renderHook(() => useBeautifyJob(() => worker as unknown as Worker));
    await act(() => result.current.start([png], settings));
    act(() =>
      worker.onmessage?.({
        data: { type: 'error', message: 'shot.png could not be opened.', fileName: 'shot.png' },
      } as MessageEvent<BeautifyReply>),
    );
    expect(result.current.job).toMatchObject({ status: 'error', fileName: 'shot.png' });
  });
});
