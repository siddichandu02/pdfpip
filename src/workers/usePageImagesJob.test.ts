import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { packShots, type PageShot } from '../lib/pdf/pack-images';
import { DEFAULT_IMAGE_OPTIONS } from '../lib/pdf/page-images';
import { LockedPdfError } from '../components/pdf-images/drawPages';
import type { ShotsReply } from './shots-protocol';
import { usePageImagesJob, type DrawPages } from './usePageImagesJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<ShotsReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  reply(msg: ShotsReply) {
    this.onmessage?.({ data: msg } as MessageEvent<ShotsReply>);
  }
}

const shot = (n: number): PageShot => ({
  name: `report-page-${n}.png`,
  bytes: new Uint8Array([n]),
  mime: 'image/png',
  width: 10,
  height: 20,
});

function setup(draw: DrawPages) {
  const workers: FakeWorker[] = [];
  const hook = renderHook(() =>
    usePageImagesJob(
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

const file = new File(['x'], 'report.pdf', { type: 'application/pdf' });

describe('usePageImagesJob', () => {
  it('draws the pages on the page, then packs them in a worker', async () => {
    let finishDraw: (s: PageShot[]) => void = () => {};
    const draw = vi.fn<DrawPages>((_f, _p, _o, onProgress) => {
      onProgress({ stage: 'working', progress: 0.5, page: 1 });
      return new Promise((resolve) => (finishDraw = resolve));
    });
    const { hook, workers } = setup(draw);
    act(() => void hook.result.current.start(file, [1, 2], DEFAULT_IMAGE_OPTIONS));
    expect(hook.result.current.job).toMatchObject({
      status: 'running',
      stage: 'working',
      progress: 0.5,
    });
    expect(hook.result.current.page).toBe(1);
    expect(workers).toHaveLength(0);

    await act(async () => finishDraw([shot(1), shot(2)]));
    expect(workers[0]?.posted[0]).toMatchObject({ zipName: 'report-images.zip' });
    act(() =>
      workers[0]?.reply({
        type: 'done',
        bytes: new Uint8Array([9]),
        name: 'report-images.zip',
        mime: 'application/zip',
        files: [],
      }),
    );
    const job = hook.result.current.job;
    expect(job).toMatchObject({ status: 'done', name: 'report-images.zip' });
    expect(job.status === 'done' && job.blob.type).toBe('application/zip');
  });

  it('says plainly when the pdf is locked', async () => {
    const draw = vi.fn<DrawPages>(() => Promise.reject(new LockedPdfError()));
    const { hook } = setup(draw);
    await act(async () => hook.result.current.start(file, [1], DEFAULT_IMAGE_OPTIONS));
    expect(hook.result.current.job).toMatchObject({
      status: 'error',
      fileName: 'report.pdf',
      message: expect.stringMatching(/password/),
    });
    act(() => hook.result.current.reset());
    expect(hook.result.current.job.status).toBe('idle');
  });

  it('ignores a draw that finishes after a reset', async () => {
    let finishDraw: (s: PageShot[]) => void = () => {};
    const draw = vi.fn<DrawPages>(() => new Promise((resolve) => (finishDraw = resolve)));
    const { hook, workers } = setup(draw);
    act(() => void hook.result.current.start(file, [1], DEFAULT_IMAGE_OPTIONS));
    act(() => hook.result.current.reset());
    await act(async () => finishDraw([shot(1)]));
    expect(workers).toHaveLength(0);
    expect(hook.result.current.job.status).toBe('idle');
  });
});

describe('packShots', () => {
  it('hands one picture back as it is', async () => {
    const out = await packShots([shot(1)], 'report-images.zip', () => {});
    expect(out).toMatchObject({ name: 'report-page-1.png', mime: 'image/png' });
    expect(out.files).toEqual([{ name: 'report-page-1.png', size: 1, width: 10, height: 20 }]);
  });

  it('zips several pictures in order', async () => {
    const out = await packShots([shot(1), shot(2), shot(3)], 'report-images.zip', () => {});
    expect(out.name).toBe('report-images.zip');
    expect(out.mime).toBe('application/zip');
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(out.bytes);
    expect(Object.keys(zip.files)).toEqual([
      'report-page-1.png',
      'report-page-2.png',
      'report-page-3.png',
    ]);
  });
});
