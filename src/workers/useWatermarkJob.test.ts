import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_MARK_OPTIONS } from '../lib/pdf/watermark-layout';
import type { WatermarkReply } from './watermark-protocol';
import { useWatermarkJob } from './useWatermarkJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<WatermarkReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: WatermarkReply) {
    this.onmessage?.({ data: msg } as MessageEvent<WatermarkReply>);
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const hook = renderHook(() =>
    useWatermarkJob(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    }),
  );
  return { hook, workers };
}

const file = new File(['x'], 'thesis.pdf', { type: 'application/pdf' });
const request = { file, options: DEFAULT_MARK_OPTIONS };

describe('useWatermarkJob', () => {
  it('sends the options and ends with a pdf blob', () => {
    const { hook, workers } = setup();
    act(() => hook.result.current.start(request));
    expect(workers[0]?.posted).toEqual([request]);

    act(() => workers[0]?.reply({ type: 'progress', stage: 'working', progress: 0.5 }));
    expect(hook.result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });

    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([1]),
        name: 'thesis-watermarked.pdf',
        pages: 4,
        perPage: 9,
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'thesis-watermarked.pdf', perPage: 9 });
    expect(job.status === 'done' && job.blob.type).toBe('application/pdf');
    expect(workers[0]?.terminate).toHaveBeenCalled();
  });

  it('passes worker errors through', () => {
    const { hook, workers } = setup();
    act(() => hook.result.current.start(request));
    act(() =>
      workers[0]?.reply({ type: 'error', message: 'Could not read it.', fileName: 'thesis.pdf' }),
    );
    expect(hook.result.current.job).toEqual({
      status: 'error',
      message: 'Could not read it.',
      fileName: 'thesis.pdf',
    });
  });
});
