/*
 * The fine print under a crash screen: what broke, in words a bug report can
 * use, and a button that copies it. Nothing is sent anywhere; the person
 * decides whether to paste it into an issue.
 */
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { crashReport } from './crashReport';

/** Folded-away details of a crash with a copy button. */
export function CrashDetails({ where, error }: { where: string; error: unknown }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const text = crashReport(where, error);
  const { t } = useI18n();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };
  return (
    <details className="group mx-auto mt-7 max-w-md text-left text-sm">
      <summary className="tap mx-auto w-fit cursor-pointer list-none rounded-lg font-semibold text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="mr-1.5 inline-block transition-transform group-open:rotate-90"
        >
          ›
        </span>
        {t('errors.whatBroke')}
      </summary>
      <pre className="mt-3 max-h-40 overflow-auto rounded-xl border border-line bg-canvas/60 p-3 text-xs leading-relaxed whitespace-pre-wrap text-muted">
        {text}
      </pre>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted" aria-live="polite">
          {t(
            copied === 'yes'
              ? 'errors.copied'
              : copied === 'no'
                ? 'errors.copyFailed'
                : 'errors.staysHere',
          )}
        </p>
        <button
          type="button"
          onClick={() => void copy()}
          className="tap shrink-0 rounded-lg font-semibold text-muted transition-colors hover:text-fg"
        >
          {t('errors.copy')}
        </button>
      </div>
    </details>
  );
}
