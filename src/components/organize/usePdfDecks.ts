import { useEffect, useRef, useState } from 'react';
import { openPdfPages, type PdfPages } from '../drop/preview';
import type { PdfPagesState } from '../pages/usePdfPages';

export interface DeckFile {
  id: string;
  file: File;
}

/**
 * Open several PDFs for drawing, keyed by queue item id. Each file opens once
 * and is closed when it leaves the list or the page goes away.
 */
export function usePdfDecks(files: readonly DeckFile[]): Record<string, PdfPagesState> {
  const [states, setStates] = useState<Record<string, PdfPagesState>>({});
  const open = useRef(new Map<string, { file: File; pages: PdfPages | null; alive: boolean }>());

  useEffect(() => {
    const map = open.current;
    const wanted = new Map(files.map((f) => [f.id, f.file]));
    for (const [id, entry] of map) {
      if (wanted.get(id) === entry.file) continue;
      entry.alive = false;
      entry.pages?.close();
      map.delete(id);
      setStates((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== id)));
    }
    for (const { id, file } of files) {
      if (map.has(id)) continue;
      const entry = { file, pages: null as PdfPages | null, alive: true };
      map.set(id, entry);
      setStates((s) => ({ ...s, [id]: { status: 'loading' } }));
      openPdfPages(file).then(
        (pages) => {
          if (!entry.alive) return pages.close();
          entry.pages = pages;
          setStates((s) => ({ ...s, [id]: { status: 'ready', pages } }));
        },
        (err: unknown) => {
          if (!entry.alive) return;
          const locked = err instanceof Error && err.name === 'PasswordException';
          setStates((s) => ({ ...s, [id]: { status: 'error', locked } }));
        },
      );
    }
  }, [files]);

  useEffect(() => {
    const map = open.current;
    return () => {
      for (const entry of map.values()) {
        entry.alive = false;
        entry.pages?.close();
      }
      map.clear();
    };
  }, []);

  return states;
}
