/*
 * Made-up files and pictures for the component catalog, all drawn on the spot
 * so the stories never fetch anything.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const hex = (color: string) => {
  const n = parseInt(color.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** A small page as a data URL: a coloured band, a few grey lines, a tinted block. */
export const samplePage = (band: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 40"><rect width="30" height="40" fill="#fff"/><rect width="30" height="9" fill="${band}"/><rect x="4" y="13" width="22" height="2" fill="#c9c3dc"/><rect x="4" y="18" width="18" height="2" fill="#c9c3dc"/><rect x="4" y="23" width="22" height="9" fill="${band}" opacity=".35"/></svg>`,
  )}`;

/** A small landscape "photo" as a data URL: sky, sun and hills. */
export const samplePhoto = (sky: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><rect width="40" height="30" fill="${sky}"/><circle cx="30" cy="8" r="4" fill="#fff6c2"/><path d="M0 30 L14 14 L24 24 L30 18 L40 30 Z" fill="#1b1033" opacity=".55"/></svg>`,
  )}`;

export const SAMPLE_PAGES = ['#7c5cff', '#ff6b8b', '#3ddc97', '#4cc9f0'].map(samplePage);
export const SAMPLE_PHOTOS = ['#4cc9f0', '#ffc857', '#ff6b8b', '#3ddc97'].map(samplePhoto);

/** A real PDF file with `pages` pages, each with a coloured header and its number. */
export async function samplePdf(name: string, band: string, pages = 3): Promise<File> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: hex(band) });
    page.drawText(name.replace(/\.pdf$/, ''), {
      x: 48,
      y: 780,
      size: 28,
      font,
      color: rgb(1, 1, 1),
    });
    for (let line = 0; line < 12; line++) {
      page.drawRectangle({
        x: 48,
        y: 680 - line * 34,
        width: line % 3 === 2 ? 320 : 500,
        height: 10,
        color: rgb(0.85, 0.83, 0.9),
      });
    }
    page.drawText(`${i + 1}`, { x: 290, y: 40, size: 14, font, color: rgb(0.5, 0.48, 0.6) });
  }
  const bytes = await doc.save();
  return new File([bytes as BlobPart], name, { type: 'application/pdf' });
}

/** A real PNG file drawn on a canvas: a sky in `color` with a sun and hills. */
export async function samplePng(name: string, color: string): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = color;
    g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#fff6c2';
    g.beginPath();
    g.arc(480, 120, 60, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(27,16,51,0.55)';
    g.beginPath();
    g.moveTo(0, 480);
    g.lineTo(220, 220);
    g.lineTo(380, 380);
    g.lineTo(480, 290);
    g.lineTo(640, 480);
    g.fill();
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  return new File([blob ?? new Blob()], name, { type: 'image/png' });
}
