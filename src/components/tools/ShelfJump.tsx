import { useReducedMotion } from 'framer-motion';
import { useI18n, useLocalShelf } from '../../i18n';
import { shelfHeadingId, type ShelfInfo, type ToolInfo, type ToolShelf } from '../../tools';

interface ShelfJumpProps {
  groups: readonly { shelf: ShelfInfo; tools: readonly ToolInfo[] }[];
  className?: string;
}

/**
 * A row of shelf names under the filters: one press scrolls to that shelf and
 * puts focus on its heading, so the next Tab lands on its first tool.
 */
export function ShelfJump({ groups, className = '' }: ShelfJumpProps) {
  const reduced = useReducedMotion();
  const { t, tn } = useI18n();
  const local = useLocalShelf();
  if (groups.length < 2) return null;

  const jump = (id: ToolShelf) => {
    const heading = document.getElementById(shelfHeadingId(id));
    if (!heading) return;
    heading.closest('section')?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
    heading.focus({ preventScroll: true });
  };

  return (
    <nav aria-label={t('browser.jump')} className={`-mx-4 sm:mx-0 ${className}`}>
      <div className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {groups.map(({ shelf, tools }) => (
          <button
            key={shelf.id}
            type="button"
            onClick={() => jump(shelf.id)}
            className="tap flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface pr-1.5 pl-3.5 text-sm font-semibold whitespace-nowrap text-fg shadow-soft backdrop-blur-xl transition-[border-color,translate] duration-150 hover:-translate-y-0.5 hover:border-line-strong active:translate-y-0 motion-reduce:hover:translate-y-0 pointer-coarse:h-10"
          >
            {local(shelf).name}
            <span
              className="grid h-6 min-w-6 place-items-center rounded-full bg-surface-strong px-1.5 text-xs text-muted tabular-nums"
              aria-label={tn('browser.count', tools.length)}
            >
              {tools.length}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
