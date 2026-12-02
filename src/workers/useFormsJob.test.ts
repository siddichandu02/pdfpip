import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FillFormReply, ScanFormReply } from './forms-protocol';
import { useFormsJob, useScanForm } from './useFormsJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<unknown>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: ScanFormReply | FillFormReply) {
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

const file = new File(['x'], 'lease.pdf', { type: 'application/pdf' });

describe('useFormsJob', () => {
  it('sends the answers and ends with a pdf blob', () => {
    const { workers, make } = factory();
    const hook = renderHook(() => useFormsJob(make));
    act(() => hook.result.current.start(file, { name: 'Ana' }, true));
    expect(workers[0]?.posted).toEqual([
      { op: 'fill', file, changes: { name: 'Ana' }, flatten: true },
    ]);
    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([1]),
        name: 'lease-filled.pdf',
        changed: 1,
        flattened: true,
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'lease-filled.pdf', flattened: true });
    expect(job.status === 'done' && job.blob.type).toBe('application/pdf');
  });

  it('shows the message when filling fails', () => {
    const { workers, make } = factory();
    const hook = renderHook(() => useFormsJob(make));
    act(() => hook.result.current.start(file, {}, false));
    act(() => workers[0]?.reply({ type: 'error', message: 'no', fileName: 'lease.pdf' }));
    expect(hook.result.current.job).toMatchObject({ status: 'error', message: 'no' });
  });
});

describe('useScanForm', () => {
  it('looks for fields as soon as there is a file', () => {
    const { workers, make } = factory();
    const hook = renderHook(({ f }: { f?: File }) => useScanForm(f, make), {
      initialProps: { f: undefined as File | undefined },
    });
    expect(workers).toHaveLength(0);
    hook.rerender({ f: file });
    expect(workers[0]?.posted).toEqual([{ op: 'scan', file }]);
    act(() =>
      workers[0]?.reply({
        type: 'done',
        fields: [],
        pages: 2,
        signatures: 0,
        signed: false,
        xfa: true,
        calculates: false,
      }),
    );
    expect(hook.result.current.scan).toMatchObject({ status: 'done', pages: 2, xfa: true });
  });
});
