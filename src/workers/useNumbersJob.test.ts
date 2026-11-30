import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_NUMBER_OPTIONS } from '../lib/pdf/number-format';
import type { NumbersReply } from './numbers-protocol';
import { useNumbersJob } from './useNumbersJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<NumbersReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: NumbersReply) {
    this.onmessage?.({ data: msg } as MessageEvent<NumbersReply>);
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const hook = renderHook(() =>
    useNumbersJob(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    }),
  );
  return { hook, workers };
}

const file = new File(['x'], 'thesis.pdf', { type: 'application/pdf' });
const request = { file, options: DEFAULT_NUMBER_OPTIONS };

describe('useNumbersJob', () => {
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
        name: 'thesis-numbered.pdf',
        pages: 4,
        numbered: 3,
        first: '1',
        last: '3',
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'thesis-numbered.pdf', numbered: 3 });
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
