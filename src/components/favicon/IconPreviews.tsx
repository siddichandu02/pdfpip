import { motion } from 'framer-motion';
import { shortName, type IconLook, type SiteInfo } from '../../lib/image/favicon';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import type { OpenedShot } from '../shot/useShot';
import { IconCanvas } from './IconCanvas';

/** Plain grey stand-ins for the other apps and tabs around yours. */
function Blank({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block ${className}`} />;
}

/** A browser window with your icon in the front tab, as small as it really is. */
function BrowserTabs({ pic, look, site }: { pic: OpenedShot; look: IconLook; site: SiteInfo }) {
  const { t } = useI18n();
  const name = site.name.trim() || t('favicon.mySite');
  return (
    <figure className="min-w-0">
      <div className="overflow-hidden rounded-2xl border border-line bg-[#e7e4f3] text-[#1b1733]">
        <div className="flex items-end gap-1 px-3 pt-2.5">
          <span aria-hidden="true" className="mr-2 mb-2.5 flex gap-1.5">
            {['#ff6b8b', '#ffc857', '#3ddc97'].map((c) => (
              <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
            ))}
          </span>
          <div
            className="flex min-w-0 flex-1 items-center gap-2 rounded-t-xl bg-white px-3 py-2 sm:max-w-60"
            data-testid="tab-preview"
          >
            <IconCanvas pic={pic} look={look} size={32} shown={16} label={t('favicon.inTab')} />
            <span className="truncate text-[13px] font-medium">{name}</span>
            <span aria-hidden="true" className="ml-auto text-xs opacity-70">
              ×
            </span>
          </div>
          <div
            aria-hidden="true"
            className="hidden min-w-0 flex-1 items-center gap-2 rounded-t-xl px-3 py-2 opacity-60 sm:flex sm:max-w-44"
          >
            <Blank className="size-4 rounded-full bg-[#1b1733]/15" />
            <Blank className="h-2 w-20 rounded-full bg-[#1b1733]/15" />
          </div>
        </div>
        <div className="flex items-center gap-3 bg-white px-3 py-2">
          <span aria-hidden="true" className="text-xs opacity-70">
            ‹ ›
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[#f1eff8] px-3 py-1.5 text-xs">
            <IconCanvas pic={pic} look={look} size={32} shown={14} />
            <span className="truncate opacity-75">{t('favicon.yourSite')}</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted">{t('favicon.tabCaption')}</figcaption>
    </figure>
  );
}

/** A phone home screen with your app among the others. */
function HomeScreen({
  pic,
  look,
  site,
  variant,
}: {
  pic: OpenedShot;
  look: IconLook;
  site: SiteInfo;
  variant: 'apple' | 'maskable';
}) {
  const { t } = useI18n();
  const label = shortName(site.name.trim() ? site.name : t('favicon.mySite'));
  const apple = variant === 'apple';
  // iPhones round the corners into a squircle; Android cuts maskable icons to a circle.
  const shape = apple ? 'rounded-[22%]' : 'rounded-full';
  return (
    <figure className="min-w-0">
      <div
        className="grid grid-cols-3 justify-items-center gap-x-2 gap-y-3 rounded-2xl border border-line px-3 pt-5 pb-3"
        style={{
          background: apple
            ? 'radial-gradient(circle at 20% 10%, #ffc857 0, #ffc85700 55%), radial-gradient(circle at 90% 90%, #7c5cff 0, #7c5cff00 60%), #ff8aa5'
            : 'radial-gradient(circle at 80% 0%, #4cc9f0 0, #4cc9f000 60%), radial-gradient(circle at 0% 100%, #3ddc97 0, #3ddc9700 60%), #26335e',
        }}
      >
        <Blank className={`size-11 bg-white/35 ${shape}`} />
        <span className="flex w-[4.5rem] flex-col items-center gap-1">
          <IconCanvas
            pic={pic}
            look={look}
            size={apple ? 180 : 512}
            variant={variant}
            shown={44}
            label={apple ? t('favicon.onIphone') : t('favicon.onAndroid')}
            className={`${shape} shadow-[0_3px_10px_rgb(0_0_0/0.25)]`}
          />
          <span className="w-full truncate text-center text-[10.5px] font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.4)]">
            {label}
          </span>
        </span>
        <Blank className={`size-11 bg-white/35 ${shape}`} />
        <Blank className={`size-11 bg-white/25 ${shape}`} />
        <Blank className={`size-11 bg-white/25 ${shape}`} />
        <Blank className={`size-11 bg-white/25 ${shape}`} />
      </div>
      <figcaption className="mt-2 text-xs text-muted">
        {apple ? t('favicon.iphoneHome') : t('favicon.androidHome')}
      </figcaption>
    </figure>
  );
}

const LADDER = [
  { size: 512, shown: 60, variant: 'plain' },
  { size: 192, shown: 48, variant: 'plain' },
  { size: 180, shown: 44, variant: 'apple' },
  { size: 512, shown: 48, variant: 'maskable' },
  { size: 32, shown: 32, variant: 'plain' },
  { size: 16, shown: 16, variant: 'plain' },
] as const;

/** Every size you get, side by side, plus the 16 pixel one up close. */
function Ladder({ pic, look }: { pic: OpenedShot; look: IconLook }) {
  const { t } = useI18n();
  // Apple is a name, so it reads the same in every language.
  const caption = (r: (typeof LADDER)[number]) =>
    r.variant === 'apple'
      ? 'Apple'
      : r.variant === 'maskable'
        ? t('favicon.maskable')
        : `${r.size}`;
  return (
    <figure className="min-w-0">
      <ul className="flex flex-wrap items-end gap-x-3 gap-y-3 rounded-2xl border border-line bg-canvas/40 p-4">
        {LADDER.map((r) => (
          <li key={`${r.variant}-${r.size}`} className="flex flex-col items-center gap-1.5">
            <span className="shot-checker relative block rounded-md">
              <IconCanvas
                pic={pic}
                look={look}
                size={r.size}
                variant={r.variant}
                shown={r.shown}
                label={t(`favicon.${r.variant}Icon`, { size: r.size })}
              />
              {r.variant === 'maskable' ? (
                <span
                  aria-hidden="true"
                  title={t('favicon.safeZone')}
                  className="absolute inset-[10%] rounded-full border border-dashed border-white mix-blend-difference"
                />
              ) : null}
            </span>
            <span className="text-xs font-semibold text-muted">{caption(r)}</span>
          </li>
        ))}
        <li className="flex flex-col items-center gap-1.5">
          <span className="shot-checker block rounded-md">
            <IconCanvas pic={pic} look={look} size={16} shown={48} label={t('favicon.enlarged')} />
          </span>
          <span className="text-xs font-semibold text-muted">{t('favicon.upClose')}</span>
        </li>
      </ul>
      <figcaption className="mt-2 text-xs text-muted">{t('favicon.everySize')}</figcaption>
    </figure>
  );
}

/** Your icon where people will actually see it, redrawn as you change it. */
export function IconPreviews({
  pic,
  look,
  site,
}: {
  pic: OpenedShot;
  look: IconLook;
  site: SiteInfo;
}) {
  const still = useStillMotion();
  return (
    <motion.div
      className="grid gap-5"
      data-testid="icon-previews"
      data-fit={look.fit}
      data-ground={look.ground.kind}
      initial={still ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
    >
      <BrowserTabs pic={pic} look={look} site={site} />
      <div className="grid grid-cols-2 gap-3">
        <HomeScreen pic={pic} look={look} site={site} variant="apple" />
        <HomeScreen pic={pic} look={look} site={site} variant="maskable" />
      </div>
      <Ladder pic={pic} look={look} />
    </motion.div>
  );
}
