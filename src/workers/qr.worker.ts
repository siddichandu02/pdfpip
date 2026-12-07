/// <reference lib="webworker" />
/*
 * Worker for the QR code maker tool: scans the designed code back to check
 * it still reads as the right text, using lib/qr/check. It runs off the main
 * thread so the page stays smooth on big files, and nothing it reads ever
 * leaves the device. The messages it takes and sends back (progress through
 * the real stages, the result, or an error) are typed in qr-protocol.ts.
 */
import { scansAs } from '../lib/qr/check';
import type { QrChecked, QrReply, QrWorkerRequest } from './qr-protocol';

const post = (msg: QrReply | QrChecked) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg);

self.onmessage = (event: MessageEvent<QrWorkerRequest>) => {
  const req = event.data;
  const scans = scansAs(req.shot, req.text);
  if (req.op === 'check') post({ type: 'checked', id: req.id, scans });
  else post({ type: 'done', name: req.name, png: req.png, svg: req.svg, scans });
};
