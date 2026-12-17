import { useEffect, useState } from 'react';
import { BrowserTooOld } from '../components/pages/BrowserTooOld';
import { canRedrawPhotos } from '../lib/browserSupport';
import { Link, useParams } from 'react-router-dom';
import { rememberTool } from '../components/palette/recent';
import { markOpened } from '../components/tools/opened';
import { ToolIdContext } from '../components/badges/useBadges';
import { PrivacyPill } from '../components/privacy/PrivacyPill';
import { Badge } from '../components/ui';
import { accentText } from '../components/ui/accent';
import { useI18n, useLocalTool } from '../i18n';
import { getTool, type ToolInfo } from '../tools';
import { useDocumentTitle } from '../useDocumentTitle';
import NotFound from './NotFound';
import { titleSize } from './titleSize';
import { ToolPanel } from './toolPanels';

export default function ToolPage() {
  const { id } = useParams();
  const tool = getTool(id);
  if (!tool) return <NotFound />;
  return <ToolView tool={tool} />;
}

function ToolView({ tool }: { tool: ToolInfo }) {
  const { t } = useI18n();
  const shown = useLocalTool()(tool.id) ?? tool;
  useDocumentTitle(shown.name);
  // The privacy check counts from the moment this tool opened.
  const [openedAt] = useState(() => performance.now());

  useEffect(() => {
    if (tool.ready) {
      rememberTool(tool.id);
      markOpened(tool.id);
    }
  }, [tool]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-8 sm:pt-20">
      <Link
        to="/"
        className="tap inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-muted transition-colors hover:text-fg"
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
          <path
            d="M10 3 5 8l5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {t('footer.allTools')}
      </Link>
      <h1
        className={`mt-6 font-display ${titleSize(shown.name)} leading-none font-extrabold tracking-tight break-words sm:text-7xl ${accentText[tool.accent]}`}
      >
        {shown.name}
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">{shown.blurb}</p>
      {tool.ready ? <PrivacyPill since={openedAt} className="mt-6" /> : null}
      {tool.ready ? null : (
        <Badge accent={tool.accent} dot className="mt-8 px-3.5 py-1 text-sm">
          Being built right now
        </Badge>
      )}
      <div className="max-w-3xl">
        {tool.needsCanvas && !canRedrawPhotos() ? (
          <BrowserTooOld toolName={shown.name} accent={tool.accent} />
        ) : (
          <ToolIdContext.Provider value={tool.id}>
            <ToolPanel tool={tool} />
          </ToolIdContext.Provider>
        )}
      </div>
    </div>
  );
}
