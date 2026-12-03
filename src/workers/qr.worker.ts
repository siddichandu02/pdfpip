/// <reference lib="webworker" />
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
