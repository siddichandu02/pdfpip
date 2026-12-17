import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { CrashDetails } from '../components/result/CrashDetails';
import { ErrorCard } from '../components/result/ErrorCard';
import { accentText } from '../components/ui/accent';
import { useI18n } from '../i18n';
import type { ToolInfo } from '../tools';
import { isLoadError } from './loadError';
import { loaderFor } from './toolLoaders';
import { hasNewerVersion } from '../workers/appVersion';
import type { FailReason } from '../workers/useWorkerJob';

function makePanel(id: string) {
  return lazy(() => loaderFor(id)().then((p) => ({ default: p })));
}

/** The tool's own controls, loaded on demand. */
export function ToolPanel({ tool }: { tool: ToolInfo }) {
  // Bumped on retry so a failed load gets a fresh attempt.
  const [attempt, setAttempt] = useState(0);
  const [Panel, setPanel] = useState(() => makePanel(tool.id));
  return (
    <PanelBoundary
      key={attempt}
      toolName={tool.name}
      onRetry={() => {
        // lazy() remembers a failed load, so start over with a new one.
        setPanel(makePanel(tool.id));
        setAttempt((n) => n + 1);
      }}
    >
      <Suspense fallback={<PanelPlaceholder tool={tool} />}>
        <Panel tool={tool} />
      </Suspense>
    </PanelBoundary>
  );
}

/**
 * Shown while the tool loads. It waits a moment before it appears, so a quick
 * load (the usual case) never flashes it. It is tall enough to keep the footer
 * below the first screen, as the real panel does, so nothing jumps when the
 * tool arrives on a slow connection.
 */
export function PanelPlaceholder({ tool }: { tool: ToolInfo }) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      className="panel-wait mt-12 flex min-h-[max(16rem,min(calc(100svh-30rem),30rem))] flex-col items-center justify-center gap-4 rounded-panel border-2 border-dashed border-line bg-surface/50 px-6 py-12 backdrop-blur-xl sm:mt-16"
    >
      <span aria-hidden="true" className="panel-wait-sheets">
        <span />
        <span />
        <span className={accentText[tool.accent]} />
      </span>
      <span className="text-sm font-semibold text-muted">
        {t('errors.loading', { name: tool.name })}
      </span>
    </div>
  );
}

interface BoundaryProps {
  children: ReactNode;
  onRetry: () => void;
  /** Named on the crash screen, e.g. "Merge PDF". */
  toolName?: string;
}

interface BoundaryState {
  failed: boolean;
  /** `load`: the tool's code never arrived. `crash`: it arrived and then broke. */
  kind?: 'load' | 'crash';
  error?: unknown;
  reason?: FailReason;
}

/**
 * Wraps each tool. A tool that could not be fetched gets a retry (or a reload
 * after a new release); a tool that broke while in use gets Pip's crash screen,
 * which starts the tool over and says what broke.
 */
export class PanelBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failed: true, error, kind: isLoadError(error) ? 'load' : 'crash' };
  }

  componentDidCatch() {
    void hasNewerVersion().then((newer) => {
      if (newer) this.setState({ reason: 'updated' });
    });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <PanelFailure
        crashed={this.state.kind === 'crash'}
        error={this.state.error}
        reason={this.state.reason}
        toolName={this.props.toolName}
        onRetry={this.props.onRetry}
      />
    );
  }
}

/** What a broken or missing tool shows; a function so it can read the language. */
function PanelFailure({
  crashed,
  error,
  reason,
  toolName,
  onRetry,
}: {
  crashed: boolean;
  error: unknown;
  reason?: FailReason;
  toolName?: string;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  const updated = reason === 'updated';
  const home = () => window.location.assign(import.meta.env.BASE_URL);
  if (crashed && !updated) {
    const name = toolName ?? t('errors.someTool');
    return (
      <div className="mt-12 sm:mt-16">
        <ErrorCard
          title={t('errors.toolCrash', { name })}
          message={t('errors.toolCrashLine')}
          retryLabel={t('errors.startOver')}
          onRetry={onRetry}
          onBack={home}
          backLabel={t('errors.allTools')}
        >
          <CrashDetails where={name} error={error} />
        </ErrorCard>
      </div>
    );
  }
  return (
    <div className="mt-12 sm:mt-16">
      <ErrorCard
        title={t(updated ? 'errors.newer' : 'errors.toolLoad')}
        message={t(updated ? 'errors.newerLine' : 'errors.toolLoadLine')}
        reason={reason}
        onRetry={onRetry}
        onBack={home}
        backLabel={t('errors.allTools')}
      />
    </div>
  );
}
