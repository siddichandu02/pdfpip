import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDeferredValue, useMemo, useState } from 'react';
import {
  byShelf,
  filterTools,
  rankTools,
  shelfHeadingId,
  type CategoryFilter as Category,
  type ToolInfo,
} from '../../tools';
import { Pip } from '../pip/Pip';
import { Button } from '../ui';
import { CategoryFilter, type CategoryOption } from './CategoryFilter';
import { RecentTools } from './RecentTools';
import { ShelfJump } from './ShelfJump';
import { ToolGrid } from './ToolGrid';
import { ToolSearch } from './ToolSearch';
import { useNewTools } from './useNewTools';

const typeName: Record<Exclude<Category, 'all'>, string> = { pdf: 'PDF', image: 'image' };

/**
 * Tool grid with a type filter and a search box above it. With nothing typed
 * the tools sit on shelves by what they are for; a search looks through every
 * tool and lists the best matches first.
 */
export function ToolBrowser({ tools }: { tools: readonly ToolInfo[] }) {
  const reduced = useReducedMotion();
  const [category, setCategory] = useState<Category>('all');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const q = deferredQuery.trim();
  const fresh = useNewTools(tools);

  // Every tool that matches the words, whatever the type filter says.
  const matches = useMemo(() => (q ? rankTools(tools, q) : tools), [tools, q]);
  const options = useMemo<CategoryOption[]>(
    () => [
      { value: 'all', label: 'All', count: matches.length },
      { value: 'pdf', label: 'PDF', count: filterTools(matches, 'pdf', '').length },
      { value: 'image', label: 'Image', count: filterTools(matches, 'image', '').length },
    ],
    [matches],
  );
  const shown = useMemo(() => filterTools(matches, category, ''), [matches, category]);
  const shelves = useMemo(() => byShelf(shown), [shown]);
  const filtered = category !== 'all' || q !== '';

  const showAll = () => {
    setCategory('all');
    setQuery('');
  };

  // Nothing of this type matches, but the other type has some.
  const elsewhere = shown.length === 0 && category !== 'all' ? matches : [];
  const other = category === 'pdf' ? 'image' : 'pdf';

  return (
    <div>
      <RecentTools className="mt-4" />
      <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
        <CategoryFilter
          options={options}
          value={category}
          onChange={setCategory}
          className="self-start"
        />
        <ToolSearch value={query} onChange={setQuery} className="sm:w-72" />
      </div>

      <p className="sr-only" aria-live="polite" data-testid="tool-count">
        {filtered ? `Showing ${shown.length} of ${tools.length} tools` : ''}
      </p>

      {q ? (
        <ToolGrid
          tools={shown}
          fresh={fresh}
          className="mt-5 sm:mt-6"
          label={`Tools matching ${q}`}
        />
      ) : (
        <>
          <ShelfJump groups={shelves} className="mt-5 sm:mt-6" />
          {shelves.map(({ shelf, tools: onShelf }) => (
            <section
              key={shelf.id}
              aria-labelledby={shelfHeadingId(shelf.id)}
              className="mt-8 scroll-mt-24 first-of-type:mt-6 sm:mt-12"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                <h3
                  id={shelfHeadingId(shelf.id)}
                  tabIndex={-1}
                  className="flex items-baseline gap-2.5 rounded font-display text-xl font-bold tracking-tight outline-offset-4 sm:text-2xl"
                >
                  {shelf.name}
                  <span className="font-sans text-sm font-semibold text-muted tabular-nums">
                    {onShelf.length}
                  </span>
                </h3>
                <p className="text-sm text-muted">{shelf.line}</p>
              </div>
              <ToolGrid
                tools={onShelf}
                fresh={fresh}
                featureEnds
                cardHeading="h4"
                className="mt-4 sm:mt-5"
              />
            </section>
          ))}
        </>
      )}

      <AnimatePresence initial={false}>
        {shown.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: reduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="mt-5 flex flex-col items-center rounded-panel border border-dashed border-line-strong px-6 py-12 text-center sm:mt-6"
          >
            <Pip pose="puzzled" className="h-28" />
            {elsewhere.length > 0 && category !== 'all' ? (
              <>
                <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-balance">
                  No {typeName[category]} tool called “{q}”
                </h3>
                <p className="mt-1.5 max-w-sm text-muted">
                  {elsewhere.length === 1
                    ? `1 ${typeName[other]} tool matches.`
                    : `${elsewhere.length} ${typeName[other]} tools match.`}
                </p>
                <Button variant="ghost" className="mt-5" onClick={() => setCategory(other)}>
                  Show {typeName[other]} tools
                </Button>
              </>
            ) : (
              <>
                <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-balance">
                  {q ? `No tool called “${q}” yet` : 'No tools here yet'}
                </h3>
                <p className="mt-1.5 max-w-sm text-muted">
                  Try a shorter word like “pdf” or “photo”, or look through every tool.
                </p>
                <Button variant="ghost" className="mt-5" onClick={showAll}>
                  Show all tools
                </Button>
              </>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
