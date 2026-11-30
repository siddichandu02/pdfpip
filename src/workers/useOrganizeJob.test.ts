import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { OrganizeReply } from './organize-protocol';
import { useOrganizeJob } from './useOrganizeJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<OrganizeReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: OrganizeReply) {
    this.onmessage?.({ data: msg } as MessageEvent<OrganizeReply>);
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const hook = renderHook(() =>
    useOrganizeJob(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    }),
  );
  return { hook, workers };
}

const files = [new File(['x'], 'a.pdf', { type: 'application/pdf' })];
const request = {
  files,
  slots: [
    { kind: 'page' as const, file: 0, page: 0, turns: 0 },
    { kind: 'blank' as const, turns: 0 },
  ],
};

describe('useOrganizeJob', () => {
  it('sends the files and page list and ends with a pdf blob', () => {
    const { hook, workers } = setup();
    act(() => hook.result.current.start(request));
    expect(workers[0]?.posted).toEqual([request]);

    act(() => workers[0]?.reply({ type: 'progress', stage: 'working', progress: 0.5 }));
    expect(hook.result.current.job).toMatchObject({ stage: 'working', progress: 0.5 });

    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([1]),
        name: 'a-organized.pdf',
        pages: 2,
        blanks: 1,
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'a-organized.pdf', pages: 2, blanks: 1 });
    expect(job.status === 'done' && job.blob.type).toBe('application/pdf');
    expect(workers[0]?.terminate).toHaveBeenCalled();
  });

  it('passes worker errors through with the file name', () => {
    const { hook, workers } = setup();
    act(() => hook.result.current.start(request));
    act(() => workers[0]?.reply({ type: 'error', message: 'a.pdf is broken', fileName: 'a.pdf' }));
    expect(hook.result.current.job).toMatchObject({
      status: 'error',
      message: 'a.pdf is broken',
      fileName: 'a.pdf',
    });
  });
});
