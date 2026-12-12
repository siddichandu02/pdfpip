/**
 * Tool and shelf wording in the current language. The registry in tools.ts
 * stays English (ids, keywords, routes); these helpers swap in the translated
 * name and blurb and keep the English words searchable, so "merge" still
 * finds Unir PDF.
 */
import { useCallback, useMemo } from 'react';
import { getTool, TOOLS, type ShelfInfo, type ToolInfo } from '../tools';
import { useI18n, type Key } from './context';

type Say = (key: Key) => string;

export function localTool(tool: ToolInfo, t: Say, english: boolean): ToolInfo {
  if (english) return tool;
  const key = `tools.${tool.id}` as const;
  return {
    ...tool,
    name: t(`${key}.name` as Key),
    blurb: t(`${key}.blurb` as Key),
    keywords: [...(tool.keywords ?? []), tool.name, tool.blurb],
  };
}

export function localShelf(shelf: ShelfInfo, t: Say, english: boolean): ShelfInfo {
  if (english) return shelf;
  return {
    ...shelf,
    name: t(`shelves.${shelf.id}.name` as Key),
    line: t(`shelves.${shelf.id}.line` as Key),
  };
}

/** Every tool (or the ones given) with its wording in the current language. */
export function useLocalTools(tools: readonly ToolInfo[] = TOOLS): readonly ToolInfo[] {
  const { t, locale } = useI18n();
  return useMemo(
    () => tools.map((tool) => localTool(tool, t, locale === 'en')),
    [tools, t, locale],
  );
}

/** Looks up one tool by id, translated. */
export function useLocalTool() {
  const { t, locale } = useI18n();
  return useCallback(
    (id: string | undefined) => {
      const tool = getTool(id);
      return tool ? localTool(tool, t, locale === 'en') : undefined;
    },
    [t, locale],
  );
}

/** Translates a shelf's name and line. */
export function useLocalShelf() {
  const { t, locale } = useI18n();
  return useCallback((shelf: ShelfInfo) => localShelf(shelf, t, locale === 'en'), [t, locale]);
}
