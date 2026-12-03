/** The small part of the Tesseract build we use (it ships without types). */
declare module 'tesseract.js-core/tesseract-core-simd-lstm.js' {
  import type { OcrCore } from './engine';
  const load: (options: {
    wasmBinary: Uint8Array;
    TesseractProgress?: (percent: number) => void;
  }) => Promise<OcrCore>;
  export default load;
}
