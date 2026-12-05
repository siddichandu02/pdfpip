import { useCallback, useEffect, useRef, useState } from 'react';

export interface CopyState {
  /** Key of what was copied last, for a moment after. */
  copied: string | null;
  /** What to tell screen readers, including when the browser refused. */
  message: string;
  copy: (text: string, key: string, said?: string) => Promise<boolean>;
}

/** Copy text to the clipboard and remember what was copied for a moment. */
export function useCopy(): CopyState {
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(async (text: string, key: string, said = text) => {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setMessage(`Copied ${said}.`);
      timer.current = window.setTimeout(() => setCopied(null), 1400);
      return true;
    } catch {
      setCopied(null);
      setMessage(`This browser blocked copying. ${said} is shown on screen to copy by hand.`);
      return false;
    }
  }, []);

  return { copied, message, copy };
}
