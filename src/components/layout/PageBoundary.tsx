/*
 * Last line of defence around each page. A crash outside a tool (home, the
 * info pages, the lab) lands on Pip's crash screen instead of a blank site;
 * the header and footer stay, so the way home is always there.
 */
import { Component, Fragment, type ReactNode } from 'react';
import { isLoadError } from '../../routes/loadError';
import { CrashDetails } from '../result/CrashDetails';
import { ErrorCard } from '../result/ErrorCard';

interface Props {
  children: ReactNode;
  /** Reload the page. Swappable for tests. */
  onReload?: () => void;
}

interface State {
  error?: unknown;
  /** Bumped by "Try again" so the page mounts fresh. */
  attempt: number;
}

export class PageBoundary extends Component<Props, State> {
  state: State = { attempt: 0 };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error ?? new Error('Unknown error') };
  }

  private retry = () => {
    if (isLoadError(this.state.error)) {
      (this.props.onReload ?? (() => window.location.reload()))();
      return;
    }
    this.setState((s) => ({ error: undefined, attempt: s.attempt + 1 }));
  };

  render() {
    const { error, attempt } = this.state;
    if (error === undefined) return <Fragment key={attempt}>{this.props.children}</Fragment>;
    const load = isLoadError(error);
    return (
      <div className="mx-auto max-w-3xl px-4 pt-10 pb-16 sm:px-8 sm:pt-20">
        <ErrorCard
          title={load ? 'This page did not load' : 'This page tripped over something'}
          message={
            load
              ? 'Part of the page could not be fetched. Check your connection, then reload.'
              : 'Something on the page broke. Your files are still only on this device and nothing was sent anywhere.'
          }
          retryLabel={load ? 'Reload page' : 'Try again'}
          onRetry={this.retry}
          onBack={() => window.location.assign(import.meta.env.BASE_URL)}
          backLabel="All tools"
        >
          {load ? null : (
            <CrashDetails where={`Page ${window.location.hash || '#/'}`} error={error} />
          )}
        </ErrorCard>
      </div>
    );
  }
}
