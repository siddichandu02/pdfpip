import { useI18n } from '../../i18n';
import { isHexColor, type IconLook, type SiteInfo } from '../../lib/image/favicon';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import type { OpenedShot } from '../shot/useShot';
import { IconFields } from './IconFields';
import { IconPreviews } from './IconPreviews';

/** The previews next to the settings, and the save button. */
export function IconPanel({
  pic,
  look,
  site,
  accent,
  soft,
  onLook,
  onSite,
  onReset,
  onRun,
}: {
  pic: OpenedShot;
  look: IconLook;
  site: SiteInfo;
  accent: Accent;
  soft: string | null;
  onLook: (patch: Partial<IconLook>) => void;
  onSite: (patch: Partial<SiteInfo>) => void;
  onReset: () => void;
  onRun: () => void;
}) {
  const { t } = useI18n();
  const ready = isHexColor(site.themeColor);
  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight">{t('favicon.heading')}</h2>
        <button
          type="button"
          onClick={onReset}
          className="text-sm font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          {t('favicon.firstLook')}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{t('favicon.intro')}</p>

      <div className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        <div className="min-w-0">
          <IconPreviews pic={pic} look={look} site={site} />
        </div>
        <div className="min-w-0">
          <IconFields
            look={look}
            site={site}
            accent={accent}
            soft={soft}
            onLook={onLook}
            onSite={onSite}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">{t('favicon.youGet')}</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onRun}
          disabled={!ready}
          className="shrink-0"
        >
          {t('favicon.button')}
        </Button>
      </div>
    </div>
  );
}
