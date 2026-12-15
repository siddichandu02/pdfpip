import { useEffect, useId, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { jobMessageKey } from '../../i18n/jobMessages';
import { playSound } from '../../lib/sound';
import type { FailReason } from '../../workers/useWorkerJob';
import { Pip } from '../pip/Pip';
import { Button } from '../ui';
import { resultPanel } from './panel';
import { useFocusOnMount } from './useFocusOnMount';

export interface ErrorCardProps {
  title: string;
  message: string;
  /** Set when one file is to blame. Retrying would fail again, so going back leads. */
  fileName?: string;
  onRetry: () => void;
  onBack: () => void;
  backLabel?: string;
  /** `updated`: a newer version was deployed, so reloading is the fix, not retrying. */
  reason?: FailReason;
  /** Reload the page. Swappable for tests. */
  onReload?: () => void;
  /** Label of the retry button. */
  retryLabel?: string;
  /** Extra content under the buttons, e.g. details of what broke. */
  children?: ReactNode;
}

const reloadPage = () => window.location.reload();

/** Friendly failure screen: says what went wrong and offers a way forward. */
export function ErrorCard({
  title,
  message,
  fileName,
  onRetry,
  onBack,
  backLabel,
  reason,
  onReload = reloadPage,
  retryLabel,
  children,
}: ErrorCardProps) {
  const id = useId();
  const { t } = useI18n();
  const heading = useFocusOnMount<HTMLHeadingElement>();
  useEffect(() => playSound('bonk'), []);
  const updated = reason === 'updated';
  const known = jobMessageKey(message);
  const reload = (
    <Button key="reload" variant="primary" onClick={onReload}>
      {t('errors.reload')}
    </Button>
  );
  const retry = (
    <Button key="retry" variant={fileName ? 'ghost' : 'primary'} onClick={onRetry}>
      {retryLabel ?? t('errors.tryAgain')}
    </Button>
  );
  const back = (
    <Button key="back" variant={fileName && !updated ? 'primary' : 'ghost'} onClick={onBack}>
      {backLabel ?? t('errors.backToFiles')}
    </Button>
  );
  return (
    <section role="alert" aria-labelledby={id} className={resultPanel}>
      <Pip pose={updated ? 'puzzled' : 'shrug'} className="mx-auto h-32" />
      <h2
        id={id}
        ref={heading}
        tabIndex={-1}
        className="mt-5 font-display text-3xl font-bold tracking-tight text-balance outline-none"
      >
        {updated ? t('errors.newer') : title}
      </h2>
      <p className="mx-auto mt-3 max-w-md text-muted">{known ? t(known) : message}</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {updated ? [reload, back] : fileName ? [back, retry] : [retry, back]}
      </div>
      {children}
    </section>
  );
}
