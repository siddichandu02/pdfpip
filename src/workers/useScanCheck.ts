/*
 * Test scans the QR code while it is being designed: after typing pauses,
 * the code is drawn and read back in the QR worker, so the page can say
 * whether a phone camera will be able to read it.
 */
import { useEffect, useRef, useState } from 'react';
import { shootQr, type QrDesign } from '../components/qr/drawQr';
import type { QrChecked, QrCheckRequest } from './qr-protocol';
import { qrWorker } from './useQrJob';
import type { WorkerFactory } from './useWorkerJob';

/** The test scan's answer: still waiting for typing to pause, reads fine, does not read, or could not check. */
export type ScanState = 'waiting' | 'scans' | 'fails' | 'unknown';

/** Wait until typing pauses. */
const PAUSE_MS = 350;

/**
 * Test scans the code while it is being designed. `unknown` means the check
 * itself could not run (no worker, no canvas), so the page says nothing.
 */
export function useScanCheck(
  design: QrDesign | null,
  createWorker: WorkerFactory = qrWorker,
  shoot: typeof shootQr = shootQr,
): ScanState {
  const worker = useRef<Worker | null>(null);
  const runs = useRef(0);
  const [result, setResult] = useState<{ design: QrDesign; state: ScanState } | null>(null);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!design) return;
    const id = ++runs.current;
    const say = (state: ScanState) => {
      if (runs.current === id) setResult({ design, state });
    };
    const timer = window.setTimeout(() => {
      try {
        worker.current ??= createWorker();
        const w = worker.current;
        w.onmessage = (e: MessageEvent<QrChecked>) => {
          if (e.data.type === 'checked' && e.data.id === id) say(e.data.scans ? 'scans' : 'fails');
        };
        w.onerror = (e) => {
          e.preventDefault();
          w.terminate();
          worker.current = null;
          say('unknown');
        };
        const shot = shoot(design);
        const request: QrCheckRequest = { op: 'check', id, shot, text: design.text };
        w.postMessage(request, [shot.data.buffer as ArrayBuffer]);
      } catch {
        say('unknown');
      }
    }, PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [design, createWorker, shoot]);

  return design && result?.design === design ? result.state : 'waiting';
}
