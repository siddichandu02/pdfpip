import type { BadgeId } from '../../lib/badges';
import { BADGE_ACCENT } from './badgeAccent';

const POINTS = 8;
const OUTER = 46;
const VALLEY = 35;

const at = (r: number, turn: number) => {
  const a = turn * Math.PI * 2 - Math.PI / 2;
  return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
};

/** Sixteen triangles from the middle: one lit, one in shade, like a folded paper rosette. */
const FACETS = Array.from({ length: POINTS }, (_, i) => {
  const tip = at(OUTER, i / POINTS);
  const dip = at(VALLEY, (i + 0.5) / POINTS);
  const next = at(OUTER, (i + 1) / POINTS);
  return [`0,0 ${tip} ${dip}`, `0,0 ${dip} ${next}`];
}).flat();

/** Small line drawings in a 24 unit box, one per badge. */
function Glyph({ id }: { id: BadgeId }) {
  switch (id) {
    case 'first':
      return <path d="M7 3h7l4 4v14H7zM14 3v4h4" />;
    case 'merge':
      return (
        <>
          <path d="M4 6h8v12H4z" />
          <path d="M12 6h8v12h-8" />
          <path d="M9 12h6M13 10l2 2-2 2" />
        </>
      );
    case 'ten':
      return (
        <>
          <path d="M6 7l2-1.5V18" />
          <path d="M15 5.5c2.5 0 3.5 2.5 3.5 6.5s-1 6.5-3.5 6.5-3.5-2.5-3.5-6.5 1-6.5 3.5-6.5z" />
        </>
      );
    case 'explorer':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z" />
        </>
      );
    case 'offline':
      return (
        <>
          <path d="M3 11 21 4l-6 16-3.5-6.5z" />
          <path d="M11.5 13.5 21 4" />
        </>
      );
    case 'night':
      return <path d="M16.5 4.5a8 8 0 1 0 3 11.5 6.5 6.5 0 0 1-3-11.5z" />;
  }
}

/**
 * A badge folded from paper. Earned: coloured, with lit and shaded folds.
 * Not yet: flat paper showing only its crease lines.
 */
export function PaperBadge({
  id,
  earned,
  className = '',
}: {
  id: BadgeId;
  earned: boolean;
  className?: string;
}) {
  const c = `var(--${BADGE_ACCENT[id]})`;
  const deep = `color-mix(in srgb, ${c} 80%, #15123a)`;
  const light = `color-mix(in srgb, ${c} 55%, white)`;
  return (
    <svg
      viewBox="-50 -50 100 100"
      className={className}
      aria-hidden="true"
      data-earned={earned}
      data-badge={id}
      style={
        earned
          ? { filter: `drop-shadow(0 6px 8px color-mix(in srgb, ${c} 40%, transparent))` }
          : undefined
      }
    >
      {earned ? (
        <g>
          {FACETS.map((points, i) => (
            <polygon
              key={i}
              points={points}
              fill={i % 2 ? deep : c}
              stroke={i % 2 ? deep : c}
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          ))}
          <circle r="23" fill={light} />
          <circle r="23" fill="none" stroke={deep} strokeWidth="1.2" opacity="0.5" />
        </g>
      ) : (
        <g className="text-muted" fill="none" stroke="currentColor" strokeLinejoin="round">
          {FACETS.filter((_, i) => i % 2 === 0).map((points, i) => (
            <polygon
              key={i}
              points={points}
              strokeWidth="0.9"
              strokeDasharray="2.5 2.5"
              opacity="0.45"
            />
          ))}
          <circle r="23" strokeWidth="1.2" opacity="0.5" className="fill-canvas" />
        </g>
      )}
      <g
        transform="translate(-14.4 -14.4) scale(1.2)"
        fill="none"
        stroke={earned ? '#15123a' : 'currentColor'}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={earned ? undefined : 'text-muted'}
        opacity={earned ? 1 : 0.6}
      >
        <Glyph id={id} />
      </g>
    </svg>
  );
}
