import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DropZone } from '../components/drop/DropZone';
import { FileList } from '../components/drop/FileList';
import { UndoBar } from '../components/drop/UndoBar';
import { IMAGE_RULES, PDF_RULES, rulesFor } from '../components/drop/validate';
import { DoneCard } from '../components/result/DoneCard';
import { ZipContents } from '../components/result/ZipContents';
import { WaitStage } from '../components/wait/WaitStage';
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

describe('the drop sheet and file list in another language', () => {
  it('asks for files and turns the wrong ones away in Spanish', async () => {
    const onFiles = vi.fn();
    await inLocale('es', <DropZone rules={PDF_RULES} accent="violet" onFiles={onFiles} />);
    const sheet = screen.getByRole('button', { name: 'Suelta tus PDF aquí o elígelos' });
    expect(screen.getByText(/Hasta 50 archivos, 200 MB cada uno/)).toBeInTheDocument();
    fireEvent.drop(sheet, {
      dataTransfer: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(
      await screen.findByText('notes.txt no es un PDF que esta herramienta pueda abrir.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('offers a single photo in Hindi', async () => {
    await inLocale(
      'hi',
      <DropZone
        rules={rulesFor({ kind: 'image', multiple: false })}
        accent="sky"
        onFiles={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'इमेज यहाँ छोड़ें या एक इमेज चुनें' })).toBeInTheDocument();
    expect(IMAGE_RULES.kind).toBe('image');
  });

  it('labels the slips and the fold in Hindi', async () => {
    const items = Array.from({ length: 10 }, (_, i) => ({
      id: `f${i}`,
      file: file(`p${i + 1}.pdf`),
    }));
    await inLocale(
      'hi',
      <FileList
        kind="pdf"
        items={items}
        accent="violet"
        onReorder={vi.fn()}
        onMove={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByRole('list', { name: 'चुनी गई फ़ाइलें' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'p1.pdf हटाएँ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /5 और PDF/ })).toBeInTheDocument();
    expect(await screen.findByText(/सूची में 10 PDF हैं।/)).toBeInTheDocument();
  });
});

describe('the wait screen in another language', () => {
  it('names the shared steps and the skip link in Spanish', async () => {
    await inLocale(
      'es',
      <WaitStage title="Uniendo 2 PDF" current="working" progress={0.5} onSkip={vi.fn()} canSkip />,
    );
    const steps = screen.getByRole('list', { name: 'Pasos' });
    expect(steps).toHaveTextContent('Leyendo tus archivos');
    expect(steps).toHaveTextContent('Haciendo el trabajo(en curso)');
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/^Haciendo el trabajo, \d+%$/),
    );
    expect(screen.getByRole('button', { name: /^Saltar la animación/ })).toBeInTheDocument();
  });

  it("keeps a tool's own step words as they are", async () => {
    await inLocale(
      'hi',
      <WaitStage
        title="Merging"
        steps={[{ id: 'reading', label: 'Reading your PDFs' }]}
        current="reading"
        progress={0}
      />,
    );
    expect(screen.getByRole('list', { name: 'चरण' })).toHaveTextContent('Reading your PDFs');
  });
});
