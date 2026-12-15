import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';

export interface CopyState {
  /** Key of what was copied last, for a moment after. */
  copied: string | null;
  /** What to tell screen readers, including when the browser refused. */
  message: string;
  copy: (text: string, key: string, said?: string) => Promise<boolean>;
}

/** Copy text to the clipboard and remember what was copied for a moment. */
export function useCopy(): CopyState {
  const { t } = useI18n();
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(
    async (text: string, key: string, said = text) => {
      window.clearTimeout(timer.current);
      try {
        await navigator.clipboard.writeText(text);
        setCopied(key);
        setMessage(t('copy.copied', { what: said }));
        timer.current = window.setTimeout(() => setCopied(null), 1400);
        return true;
      } catch {
        setCopied(null);
        setMessage(t('copy.blocked', { what: said }));
        return false;
      }
    },
    [t],
  );

  return { copied, message, copy };
}
