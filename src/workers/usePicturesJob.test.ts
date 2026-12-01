import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ExtractReply, ScanReply } from './pictures-protocol';
import { usePictureScan, usePicturesJob } from './usePicturesJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<unknown>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: ScanReply | ExtractReply) {
    this.onmessage?.({ data: msg } as MessageEvent<unknown>);
  }
}

function factory() {
  const workers: FakeWorker[] = [];
  const make = () => {
    const w = new FakeWorker();
    workers.push(w);
    return w as unknown as Worker;
  };
  return { workers, make };
}

const file = new File(['x'], 'trip.pdf', { type: 'application/pdf' });

describe('usePicturesJob', () => {
  it('asks for the chosen keys and ends with a zip blob', () => {
    const { workers, make } = factory();
    const hook = renderHook(() => usePicturesJob(make));
    act(() => hook.result.current.start(file, ['4 0', '9 0']));
    expect(workers[0]?.posted).toEqual([{ op: 'extract', file, keys: ['4 0', '9 0'] }]);
    act(() => workers[0]?.reply({ type: 'progress', stage: 'working', progress: 0.5 }));
    expect(hook.result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });
    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([1, 2]),
        name: 'trip-pictures.zip',
        mime: 'application/zip',
        files: [{ name: 'trip-page-1-1.jpg', size: 1, width: 4, height: 3 }],
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'trip-pictures.zip' });
    expect(job.status === 'done' && job.blob.type).toBe('application/zip');
  });
});

describe('usePictureScan', () => {
  it('scans as soon as there is a file and again for a new one', () => {
    const { workers, make } = factory();
    const hook = renderHook(({ f }: { f?: File }) => usePictureScan(f, make), {
      initialProps: { f: undefined as File | undefined },
    });
    expect(workers).toHaveLength(0);
    expect(hook.result.current.scan.status).toBe('idle');

    hook.rerender({ f: file });
    expect(workers[0]?.posted).toEqual([{ op: 'scan', file }]);
    act(() =>
      workers[0]?.reply({
        type: 'done',
        images: [
          { key: '5 0', pages: [2], width: 30, height: 20, kind: 'png', previewMime: 'image/png' },
        ],
        skipped: 1,
        pages: 3,
      }),
    );
    expect(hook.result.current.scan).toMatchObject({ status: 'done', skipped: 1, pages: 3 });

    const other = new File(['y'], 'b.pdf', { type: 'application/pdf' });
    hook.rerender({ f: other });
    expect(workers[1]?.posted).toEqual([{ op: 'scan', file: other }]);
    expect(hook.result.current.scan.status).toBe('running');

    hook.rerender({ f: undefined });
    expect(hook.result.current.scan.status).toBe('idle');
  });
});
