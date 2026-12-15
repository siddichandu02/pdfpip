import type { ReactNode } from 'react';
import { useI18n, type I18n } from '../../i18n';
import { Key, Sheet } from './Sheet';
import { modKey } from './store';

interface Shortcut {
  keys: ReactNode[];
  what: string;
}

type Say = I18n['t'];

function groups(mod: string, t: Say): { title: string; where: string; items: Shortcut[] }[] {
  return [
    {
      title: t('shortcuts.anywhere.title'),
      where: t('shortcuts.anywhere.where'),
      items: [
        { keys: [mod, 'K'], what: t('shortcuts.anywhere.search') },
        { keys: ['?'], what: t('shortcuts.anywhere.list') },
        { keys: ['Esc'], what: t('shortcuts.anywhere.close') },
      ],
    },
    {
      title: t('shortcuts.home.title'),
      where: t('shortcuts.home.where'),
      items: [{ keys: ['/'], what: t('shortcuts.home.search') }],
    },
    {
      title: t('shortcuts.files.title'),
      where: t('shortcuts.files.where'),
      items: [
        { keys: ['↑', '↓'], what: t('shortcuts.files.move') },
        { keys: [mod, 'Z'], what: t('shortcuts.files.undo') },
      ],
    },
    {
      title: t('shortcuts.rotate.title'),
      where: t('shortcuts.rotate.where'),
      items: [
        { keys: ['R'], what: t('shortcuts.rotate.right') },
        { keys: ['Shift', 'R'], what: t('shortcuts.rotate.left') },
        { keys: ['Delete'], what: t('shortcuts.rotate.remove') },
      ],
    },
    {
      title: t('shortcuts.nudge.title'),
      where: t('shortcuts.nudge.where'),
      items: [
        { keys: ['←', '↑', '→', '↓'], what: t('shortcuts.nudge.nudge') },
        { keys: ['Shift', t('shortcuts.arrows')], what: t('shortcuts.nudge.bigger') },
        { keys: ['+', '−'], what: t('shortcuts.nudge.zoom') },
      ],
    },
    {
      title: t('shortcuts.view.title'),
      where: t('shortcuts.view.where'),
      items: [
        { keys: [mod, '+'], what: t('shortcuts.view.zoomIn') },
        { keys: [mod, '−'], what: t('shortcuts.view.zoomOut') },
        { keys: [mod, '0'], what: t('shortcuts.view.fit') },
        { keys: [mod, t('shortcuts.scroll')], what: t('shortcuts.view.pointer') },
      ],
    },
  ];
}

/** Every keyboard shortcut on the site, opened with "?". */
export function ShortcutsSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const list = groups(modKey(), t);
  return (
    <Sheet label={t('shortcuts.title')} onClose={onClose} testId="shortcuts-sheet">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">{t('shortcuts.title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('shortcuts.intro')}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('shortcuts.close')}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-strong hover:text-fg"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
            <path
              d="M6 6l12 12M18 6 6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      {/* Focusable so the list can be scrolled with arrow keys when it runs long. */}
      <div
        tabIndex={0}
        role="region"
        aria-label={t('shortcuts.list')}
        className="max-h-[min(60vh,32rem)] overflow-y-auto overscroll-contain px-6 py-2 focus-visible:outline-offset-[-3px]"
      >
        {list.map((g) => (
          <section key={g.title} className="border-b border-line py-4 last:border-b-0">
            <h3 className="font-display text-base font-bold tracking-tight">{g.title}</h3>
            <p className="text-xs text-muted">{g.where}</p>
            <dl className="mt-3 grid gap-2">
              {g.items.map((item) => (
                <div key={item.what} className="flex items-center justify-between gap-4">
                  <dt className="text-sm">{item.what}</dt>
                  <dd className="flex shrink-0 items-center gap-1">
                    {item.keys.map((k, i) => (
                      <Key key={i}>{k}</Key>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
