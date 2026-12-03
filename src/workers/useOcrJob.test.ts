import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LangPackError, type loadLang } from '../lib/ocr/langData';
import type { preparePhoto } from '../lib/ocr/preparePhoto';
import type { OcrReply, OcrWorkerRequest } from './ocr-protocol';
import { useOcrJob } from './useOcrJob';

class FakeWorker {
  onmessage: ((e: MessageEvent<OcrReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  posted: OcrWorkerRequest[] = [];
  terminate = vi.fn();
  postMessage(msg: OcrWorkerRequest) {
    this.posted.push(msg);
  }
  reply(msg: OcrReply) {
    this.onmessage?.({ data: msg } as MessageEvent<OcrReply>);
  }
}

const photo = (name: string) => ({ file: new File(['x'], name), turn: 0 as const });
const good: typeof preparePhoto = async (file) => ({
  name: file.name,
  blob: new Blob(['x']),
  width: 10,
  height: 10,
});
const packs: typeof loadLang = async (code) => ({ code, data: new Uint8Array([1]) });

function setup(prepare = good, getPack = packs) {
  const workers: FakeWorker[] = [];
  const factory = () => {
    const w = new FakeWorker();
    workers.push(w);
    return w as unknown as Worker;
  };
  const hook = renderHook(() => useOcrJob(factory, false, prepare, getPack));
  return { hook, workers };
}

describe('useOcrJob', () => {
  it('gets languages and photos ready, then reads in the worker', async () => {
    const { hook, workers } = setup();
    await act(async () => hook.result.current.start([photo('a.png')], ['eng', 'hin']));
    expect(workers[0]?.posted[0]?.packs.map((p) => p.code)).toEqual(['eng', 'hin']);
    expect(hook.result.current.job).toMatchObject({ status: 'running', stage: 'working' });
    act(() =>
      workers[0]?.reply({
        type: 'done',
        pages: [{ name: 'a.png', picture: 0, paragraphs: [] }],
        unreadable: [],
      }),
    );
    expect(hook.result.current.job).toMatchObject({ status: 'done', unreadable: [] });
    expect(hook.result.current.pictures).toHaveLength(1);
  });

  it('reads the rest when one photo will not open', async () => {
    const { hook, workers } = setup(async (file, turn) => {
      if (file.name === 'bad.png') throw new Error('broken');
      return good(file, turn);
    });
    await act(async () => hook.result.current.start([photo('bad.png'), photo('ok.png')], ['eng']));
    expect(workers[0]?.posted[0]?.pictures.map((p) => p.name)).toEqual(['ok.png']);
    expect(hook.result.current.unopened).toEqual(['bad.png']);
  });

  it('starts no worker when nothing opens', async () => {
    const { hook, workers } = setup(() => Promise.reject(new Error('broken')));
    await act(async () => hook.result.current.start([photo('bad.png')], ['eng']));
    expect(workers).toHaveLength(0);
    expect(hook.result.current.job).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/could not be opened/),
    });
  });

  it('says which language is missing when there is no connection', async () => {
    const { hook } = setup(good, (code) => Promise.reject(new LangPackError(code)));
    await act(async () => hook.result.current.start([photo('a.png')], ['fra']));
    expect(hook.result.current.job).toMatchObject({
      message: expect.stringMatching(/French language pack/),
    });
  });
});
