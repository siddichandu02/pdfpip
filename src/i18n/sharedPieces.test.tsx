import { render, screen, waitFor } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UndoBar } from '../components/drop/UndoBar';
import { DoneCard } from '../components/result/DoneCard';
import { ZipContents } from '../components/result/ZipContents';
import { I18nProvider } from './I18nProvider';
import { loadMessages } from './load';
import type { Locale } from './locales';

const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
const file = (name: string) => new File([new Uint8Array(8)], name, { type: 'application/pdf' });

async function inLocale(locale: Locale, node: ReactNode) {
  await loadMessages(locale);
  return render(
    <I18nProvider initial={locale}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </I18nProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:result');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = 'en';
});

describe('shared result pieces in another language', () => {
  it('shows the done card in Spanish', async () => {
    await inLocale(
      'es',
      <DoneCard accent="mint" title="Listo" fileName="a.pdf" blob={blob} details="2 B." />,
    );
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Descargar' })).toHaveAttribute('download', 'a.pdf'),
    );
    expect(screen.getByText(/Hecho en este dispositivo/)).toBeInTheDocument();
  });

  it('lists a ZIP in Hindi', async () => {
    await inLocale(
      'hi',
      <ZipContents
        accent="sky"
        blob={blob}
        items={[{ name: 'one.png' }, { name: 'two.png' }]}
        open={() => Promise.resolve([])}
      />,
    );
    expect(screen.getByText(/ZIP में 2 फ़ाइलें हैं/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'one.png सेव करें' })).toBeInTheDocument();
  });

  it('says what was removed in Spanish, one file or several', async () => {
    const entries = [file('a.pdf'), file('b.pdf')].map((f, index) => ({
      item: { id: f.name, file: f },
      index,
    }));
    const props = { accent: 'violet', onUndo: vi.fn(), onDone: vi.fn() } as const;
    const view = await inLocale(
      'es',
      <UndoBar {...props} removed={{ stamp: 1, entries: entries.slice(0, 1) }} />,
    );
    expect(screen.getByText('Quitado: a.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Deshacer/ })).toBeInTheDocument();
    view.rerender(
      <I18nProvider initial="es">
        <UndoBar {...props} removed={{ stamp: 2, entries }} />
      </I18nProvider>,
    );
    expect(await screen.findByText('2 archivos quitados')).toBeInTheDocument();
  });
});
