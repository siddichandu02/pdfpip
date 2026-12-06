import { useMemo } from 'react';
import { newToolIds, type ToolInfo } from '../../tools';
import { useOpenedTools } from './opened';

/** Ids of the tools that get a "New" badge here: recent ones not opened yet. */
export function useNewTools(tools: readonly ToolInfo[], today?: Date): ReadonlySet<string> {
  const opened = useOpenedTools();
  const day = (today ?? new Date()).toISOString().slice(0, 10);
  return useMemo(() => {
    const fresh = newToolIds(tools, new Date(`${day}T12:00:00Z`));
    for (const id of opened) fresh.delete(id);
    return fresh;
  }, [tools, opened, day]);
}
