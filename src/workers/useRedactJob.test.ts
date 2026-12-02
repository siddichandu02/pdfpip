import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LockedPdfError } from '../components/pdf-images/drawPages';
import type { PagePicture } from '../lib/pdf/redact';
import type { RedactReply } from './redact-protocol';
import { useRedactJob, type DrawRedacted } from './useRedactJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<RedactReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: RedactReply) {
    this.onmessage?.({ data: msg } as MessageEvent<RedactReply>);
  }
}

function setup(draw: DrawRedacted) {
  const workers: FakeWorker[] = [];
  const hook = renderHook(() =>
    useRedactJob(
      () => {
        const w = new FakeWorker();
        workers.push(w);
        return w as unknown as Worker;
      },
      false,
      draw,
    ),
  );
  return { hook, workers };
}

const file = new File(['x'], 'lease.pdf', { type: 'application/pdf' });
const boxes = [{ id: 'a', page: 2, x: 0, y: 0, w: 0.5, h: 0.1 }];
const picture: PagePicture = { page: 2, bytes: new Uint8Array([1]), width: 10, height: 20 };

describe('useRedactJob', () => {
  it('draws the covered pages, then hands the pictures to the worker', async () => {
    const draw = vi.fn<DrawRedacted>(async () => [picture]);
    const { hook, workers } = setup(draw);
    await act(async () => hook.result.current.start(file, boxes));
    expect(draw.mock.calls[0]?.[1]).toEqual(boxes);
    expect(workers[0]?.posted[0]).toEqual({ file, pictures: [picture], boxes: 1 });
    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([9]),
        name: 'lease-redacted.pdf',
        pages: [2],
        boxes: 1,
      }),
    );
    const { job } = hook.result.current;
    expect(job).toMatchObject({ status: 'done', name: 'lease-redacted.pdf', pages: [2] });
    expect(job.status === 'done' && job.blob.type).toBe('application/pdf');
  });

  it('starts no worker when a page cannot be drawn', async () => {
    const { hook, workers } = setup(vi.fn<DrawRedacted>(() => Promise.reject(new Error('no'))));
    await act(async () => hook.result.current.start(file, boxes));
    expect(workers).toHaveLength(0);
    expect(hook.result.current.job).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/blacking out/),
    });
  });

  it('says plainly when the pdf is locked', async () => {
    const { hook } = setup(vi.fn<DrawRedacted>(() => Promise.reject(new LockedPdfError())));
    await act(async () => hook.result.current.start(file, boxes));
    expect(hook.result.current.job).toMatchObject({ message: expect.stringMatching(/password/) });
  });
});
