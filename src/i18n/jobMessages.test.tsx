import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LockedPdfError } from '../components/pdf-images/drawPages';
import { ErrorCard } from '../components/result/ErrorCard';
import { MEMORY_MESSAGE, OLD_BROWSER_MESSAGE, UNREADABLE_MESSAGE } from '../workers/fail';
import { UPDATED_MESSAGE } from '../workers/useWorkerJob';
import { I18nProvider } from './I18nProvider';
import { jobMessageKey } from './jobMessages';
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

  it('leaves other messages alone', () => {
    expect(jobMessageKey('b.pdf could not be read.')).toBeUndefined();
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
