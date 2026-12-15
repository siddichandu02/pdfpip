import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LockedPdfError } from '../components/pdf-images/drawPages';
import { ErrorCard } from '../components/result/ErrorCard';
import { MEMORY_MESSAGE, OLD_BROWSER_MESSAGE, UNREADABLE_MESSAGE } from '../workers/fail';
import { UPDATED_MESSAGE } from '../workers/useWorkerJob';
import { I18nProvider } from './I18nProvider';
import { LangPackError } from '../lib/ocr/langData';
import { jobMessageKey, jobParts } from './jobMessages';
import { loadMessages } from './load';

// Every source file, so a new "Something went wrong while ..." line cannot
// slip past the list unnoticed.
const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('job failure messages', () => {
  it('knows the shared messages', () => {
    for (const text of [
      MEMORY_MESSAGE,
      UNREADABLE_MESSAGE,
      OLD_BROWSER_MESSAGE,
      UPDATED_MESSAGE,
      new LockedPdfError().message,
    ])
      expect(jobMessageKey(text), text).toBeDefined();
  });

  it('knows every tool fallback in the code', () => {
    const found = new Set<string>();
    for (const code of Object.values(sources))
      for (const m of code.matchAll(/'(Something went wrong while [^']+)'/g))
        if (m[1]) found.add(m[1]);
    expect(found.size).toBeGreaterThan(20);
    for (const text of found) expect(jobMessageKey(text), text).toBeDefined();
  });

  it('knows every sentence in the code that names a file', () => {
    const found = new Set<string>();
    for (const [file, code] of Object.entries(sources)) {
      if (!/\/(lib|workers)\//.test(file)) continue;
      for (const m of code.matchAll(/`([^`]*)`/g)) {
        const text = (m[1] ?? '')
          .replace(
            /\$\{\w+Reason\(\w+\)\}/g,
            'It could not be opened. It may be damaged or not really an image.',
          )
          .replace(/\$\{[^}]*\}/g, 'x');
        if (/^[A-Zx][^\n]* [^\n]* [^\n]*\.$/.test(text)) found.add(text);
      }
    }
    expect(found.size).toBeGreaterThan(15);
    // Range messages are built on the page from their own keys.
    found.delete('Page x is past the end. This PDF has x.');
    for (const text of found) expect(jobParts(text), text).toBeDefined();
  });

  it('fills in the file name and splits sentences it knows', () => {
    expect(jobParts('b.pdf could not be read. It may be damaged or not really a PDF.')).toEqual([
      { key: 'jobs.pdfUnreadable', values: { name: 'b.pdf' } },
    ]);
    expect(
      jobParts(
        'my. trip.jpg could not be resized. It could not be opened. It may be damaged or not really an image.',
      ),
    ).toEqual([
      { key: 'jobs.notResized', values: { name: 'my. trip.jpg' } },
      { key: 'jobs.notImage' },
    ]);
  });

  it('leaves other messages alone', () => {
    expect(jobMessageKey('b.pdf could not be read.')).toBeUndefined();
    expect(jobParts('Bits 3 are odd.')).toBeUndefined();
  });

  it('names a file and a language pack in Spanish', async () => {
    await loadMessages('es');
    const { rerender } = render(
      <I18nProvider initial="es">
        <ErrorCard
          title="x"
          message="a.jpg could not be compressed. It could not be opened. It may be damaged or not really an image."
          onRetry={vi.fn()}
          onBack={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudo comprimir a.jpg. No se pudo abrir. Puede estar dañada',
    );
    rerender(
      <I18nProvider initial="es">
        <ErrorCard
          title="x"
          message={new LangPackError('pol').message}
          onRetry={vi.fn()}
          onBack={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('paquete de idioma polaco');
    document.documentElement.lang = 'en';
  });

  it('shows a known message in Spanish on the error card', async () => {
    await loadMessages('es');
    render(
      <I18nProvider initial="es">
        <ErrorCard title="x" message={MEMORY_MESSAGE} onRetry={vi.fn()} onBack={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tu navegador se quedó sin memoria con esto.',
    );
    document.documentElement.lang = 'en';
  });
});
