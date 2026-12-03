import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { drawQr, QrDesign } from '../components/qr/drawQr';
import type { QrWorkerRequest } from './qr-protocol';
import { useQrJob } from './useQrJob';
import { useScanCheck } from './useScanCheck';

class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: QrWorkerRequest[] = [];
  terminate = vi.fn();
  postMessage(msg: QrWorkerRequest) {
    this.posted.push(msg);
  }
  reply(data: object) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

function factory() {
  const made: FakeWorker[] = [];
  const create = () => {
    const w = new FakeWorker();
    made.push(w);
    return w as unknown as Worker;
  };
  return { made, create };
}

const design = (text: string): QrDesign => ({
  text,
  grid: { size: 21, dark: () => false },
  look: { shape: 'blocks', ink: '#000000', paper: '#ffffff' },
  logo: null,
});
const shot = () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });

describe('useQrJob', () => {
  const draw: typeof drawQr = async () => ({ png: new Blob(['p']), svg: '<svg/>', shot: shot() });

  it('draws on the page, test scans in the worker and names both files', async () => {
    const { made, create } = factory();
    const hook = renderHook(() => useQrJob(create, false, draw));
    await act(async () => hook.result.current.start(design('hi'), 1024, 'qr-hi'));
    expect(made[0]?.posted[0]).toMatchObject({ op: 'finish', text: 'hi', name: 'qr-hi' });
    act(() =>
      made[0]?.reply({ type: 'done', name: 'qr-hi', png: new Blob(), svg: '<svg/>', scans: true }),
    );
    expect(hook.result.current.job).toMatchObject({
      status: 'done',
      name: 'qr-hi.png',
      svgName: 'qr-hi.svg',
      scans: true,
    });
  });

  it('reports a drawing that failed and can start over', async () => {
    const { create } = factory();
    const bad: typeof drawQr = async () => {
      throw new Error('no canvas');
    };
    const hook = renderHook(() => useQrJob(create, false, bad));
    await act(async () => hook.result.current.start(design('hi'), 512, 'qr-code'));
    expect(hook.result.current.job).toMatchObject({ status: 'error', fileName: 'qr-code.png' });
    act(() => hook.result.current.reset());
    expect(hook.result.current.job.status).toBe('idle');
  });
});

describe('useScanCheck', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for a pause, ignores answers about older designs, then says how it went', () => {
    const { made, create } = factory();
    const hook = renderHook(({ d }) => useScanCheck(d, create, shot), {
      initialProps: { d: design('a') },
    });
    expect(made).toHaveLength(0);
    act(() => void vi.advanceTimersByTime(400));
    expect(made[0]?.posted).toHaveLength(1);

    hook.rerender({ d: design('ab') });
    act(() => made[0]?.reply({ type: 'checked', id: 1, scans: true }));
    expect(hook.result.current).toBe('waiting');
    act(() => void vi.advanceTimersByTime(400));
    act(() => made[0]?.reply({ type: 'checked', id: 2, scans: false }));
    expect(hook.result.current).toBe('fails');
    expect(made).toHaveLength(1);
    hook.unmount();
    expect(made[0]?.terminate).toHaveBeenCalled();
  });

  it('stays quiet when the check itself cannot run', () => {
    const broken = () => {
      throw new Error('no workers');
    };
    const d = design('a');
    const hook = renderHook(() => useScanCheck(d, broken, shot));
    act(() => void vi.advanceTimersByTime(400));
    expect(hook.result.current).toBe('unknown');
  });
});
