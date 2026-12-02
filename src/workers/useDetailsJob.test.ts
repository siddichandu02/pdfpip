import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_DETAILS, WIPED_EDITS } from '../lib/pdf/doc-details';
import type { ReadDetailsReply, WriteDetailsReply } from './details-protocol';
import { useDetailsJob, useReadDetails } from './useDetailsJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<unknown>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: ReadDetailsReply | WriteDetailsReply) {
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

const file = new File(['x'], 'plan.pdf', { type: 'application/pdf' });

describe('useDetailsJob', () => {
  it('sends the edits and ends with a pdf blob', () => {
    const { workers, make } = factory();
    const hook = renderHook(() => useDetailsJob(make));
    act(() => hook.result.current.start(file, WIPED_EDITS));
    expect(workers[0]?.posted).toEqual([{ op: 'write', file, edits: WIPED_EDITS }]);
    act(() => workers[0]?.reply({ type: 'progress', stage: 'working', progress: 1 }));
    expect(hook.result.current.job).toMatchObject({ stage: 'working' });
    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([1]),
        name: 'plan-clean.pdf',
        kept: 0,
        wiped: true,
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'plan-clean.pdf', wiped: true });
    expect(job.status === 'done' && job.blob.type).toBe('application/pdf');
  });
});

describe('useReadDetails', () => {
  it('reads as soon as there is a file and again for a new one', () => {
    const { workers, make } = factory();
    const hook = renderHook(({ f }: { f?: File }) => useReadDetails(f, make), {
      initialProps: { f: undefined as File | undefined },
    });
    expect(workers).toHaveLength(0);
    hook.rerender({ f: file });
    expect(workers[0]?.posted).toEqual([{ op: 'read', file }]);
    act(() => workers[0]?.reply({ type: 'done', ...EMPTY_DETAILS, title: 'Plan', pages: 2 }));
    expect(hook.result.current.details).toMatchObject({ status: 'done', title: 'Plan', pages: 2 });

    const other = new File(['y'], 'b.pdf', { type: 'application/pdf' });
    hook.rerender({ f: other });
    expect(workers.flatMap((w) => w.posted)).toContainEqual({ op: 'read', file: other });
  });
});
