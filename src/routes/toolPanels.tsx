import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { CrashDetails } from '../components/result/CrashDetails';
import { ErrorCard } from '../components/result/ErrorCard';
import { accentText } from '../components/ui/accent';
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
 * load (the usual case) never flashes it.
 */
export function PanelPlaceholder({ tool }: { tool: ToolInfo }) {
  return (
    <div
      role="status"
      className="panel-wait mt-12 flex min-h-64 flex-col items-center justify-center gap-4 rounded-panel border-2 border-dashed border-line bg-surface/50 px-6 py-12 backdrop-blur-xl sm:mt-16"
    >
      <span aria-hidden="true" className="panel-wait-sheets">
        <span />
        <span />
        <span className={accentText[tool.accent]} />
      </span>
      <span className="text-sm font-semibold text-muted">Getting {tool.name} ready</span>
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
    const updated = this.state.reason === 'updated';
    const home = () => window.location.assign(import.meta.env.BASE_URL);
    if (this.state.kind === 'crash' && !updated) {
      const name = this.props.toolName ?? 'This tool';
      return (
        <div className="mt-12 sm:mt-16">
          <ErrorCard
            title={`${name} tripped over something`}
            message="A part of the tool broke while it was working. Your files are still only on this device and nothing was sent anywhere. Start over to add them again."
            retryLabel="Start over"
            onRetry={this.props.onRetry}
            onBack={home}
            backLabel="All tools"
          >
            <CrashDetails where={name} error={this.state.error} />
          </ErrorCard>
        </div>
      );
    }
    return (
      <div className="mt-12 sm:mt-16">
        <ErrorCard
          title={updated ? 'A newer version is ready' : 'This tool did not load'}
          message={
            updated
              ? 'The site was updated while this tab was open. Reload to get the new version.'
              : 'Part of the page could not be fetched. Check your connection and try again.'
          }
          reason={this.state.reason}
          onRetry={this.props.onRetry}
          onBack={home}
          backLabel="All tools"
        />
      </div>
    );
  }
}
