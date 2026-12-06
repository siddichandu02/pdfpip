import type { ReactNode } from 'react';

const s = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A page with a folded top-right corner, the base shape for PDF icons. */
const page = (x: number, y: number, w = 11, h = 14) => (
  <path
    d={`M${x} ${y + 1.5}a1.5 1.5 0 0 1 1.5-1.5H${x + w - 3.5}L${x + w} ${y + 3.5}V${y + h - 1.5}a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 ${x} ${y + h - 1.5}Z`}
    {...s}
  />
);

/** A photo frame with a little hill and sun, the base shape for image icons. */
const photo = (
  <>
    <rect x="3" y="5" width="18" height="14" rx="3" {...s} />
    <path d="m3.5 16.5 4.5-4.5 3.5 3.5 2.5-2.5 6 6" {...s} />
    <circle cx="15.5" cy="9.5" r="1.5" {...s} />
  </>
);

const ICONS: Record<string, ReactNode> = {
  merge: (
    <>
      {page(3, 3, 9, 12)}
      {page(12, 9, 9, 12)}
      <path d="M8 18.5h2.5M13.5 5.5H16" {...s} />
    </>
  ),
  split: (
    <>
      {page(6.5, 3)}
      <path d="M3 12h3M9 12h1.5M14 12h1.5M19 12h2" {...s} />
    </>
  ),
  rotate: (
    <>
      {page(7, 6, 10, 13)}
      <path d="M4 9a8.5 8.5 0 0 1 13-5.5M17 1.5v2.5h-2.5" {...s} />
    </>
  ),
  organize: (
    <>
      <rect x="3" y="3" width="7.5" height="9" rx="1.5" {...s} />
      <rect x="13.5" y="3" width="7.5" height="9" rx="1.5" {...s} />
      <rect x="3" y="14" width="7.5" height="7" rx="1.5" {...s} strokeDasharray="2 2.2" />
      <path d="M14 17.5h6M17 14.5l3 3-3 3" {...s} />
    </>
  ),
  'page-numbers': (
    <>
      <path d="M6 2.5h8l4.5 4.5v14.5H6z" {...s} />
      <path d="M14 2.5V7h4.5" {...s} />
      <path d="M11 17.5l1.5-1.2V19M11 19h3" {...s} />
    </>
  ),
  watermark: (
    <>
      <path d="M6 2.5h8l4.5 4.5v14.5H6z" {...s} />
      <path d="M14 2.5V7h4.5" {...s} />
      <path d="M8.5 17 15.5 10" {...s} strokeDasharray="2.2 1.8" />
    </>
  ),
  'pdf-to-images': (
    <>
      <path d="M4 2.5h7l3.5 3.5v8H4z" {...s} />
      <rect x="10" y="12" width="11" height="9" rx="2" {...s} />
      <path d="m10.5 19 3-2.5 2 1.5 2-1.5 3 2.5" {...s} />
    </>
  ),
  'extract-images': (
    <>
      <path d="M3 2.5h8l3.5 3.5v11H3z" {...s} />
      <rect x="5.5" y="9" width="6" height="5" rx="1" {...s} />
      <path d="M18 3v9.5a2.5 2.5 0 0 1-5 0V12" {...s} />
    </>
  ),
  'edit-metadata': (
    <>
      <path d="M3 2.5h8l3.5 3.5v11H3z" {...s} />
      <path d="M6 9.5h5.5M6 12.5h3.5" {...s} />
      <path d="M13 13.5h5.2l2.8 2.8-2.8 2.8H13z" {...s} />
    </>
  ),
  'fill-form': (
    <>
      <path
        d="M20 9V4a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 4 4v15.5A1.5 1.5 0 0 0 5.5 21H10"
        {...s}
      />
      <path d="M7.5 6.5h9v3h-9zM7.5 13.5H12" {...s} />
      <path d="M13 20.5l.8-3.2 5.6-5.6a1.6 1.6 0 0 1 2.3 2.3l-5.6 5.6z" {...s} />
    </>
  ),
  redact: (
    <>
      <path
        d="M20 8.5V4a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 4 4v15.5A1.5 1.5 0 0 0 5.5 21H11"
        {...s}
      />
      <path d="M7.5 6.5h9v3h-9zM7.5 13h5v3h-5z" {...s} fill="currentColor" />
      <path d="M17.5 11.5l4 4-4.5 3.5-2.5-2.5zM14.5 16.5L13.5 20l3.5-1" {...s} />
    </>
  ),
  'images-to-pdf': (
    <>
      <rect x="2.5" y="3" width="11" height="9" rx="2" {...s} />
      <path d="m3 10 3-2.5 2.5 2 2-1.5 3 2.5" {...s} />
      {page(11, 8, 10, 13)}
      <path d="M14 15h4M14 18h2.5" {...s} />
    </>
  ),
  sign: (
    <>
      <path d="M3 19c2.5 0 3-5 5-5s1 4 3 4 2.5-3 4-3 1.5 2 3 2" {...s} />
      <path d="m14 10 6-6.5a1.4 1.4 0 0 1 2 2L16 12l-3 1Z" {...s} />
    </>
  ),
  'compress-pdf': (
    <>
      {page(6.5, 5, 11, 14)}
      <path d="M12 1.5v4m-2-2 2 2 2-2M12 22.5v-4m-2 2 2-2 2 2" {...s} />
    </>
  ),
  'compress-image': (
    <>
      {photo}
      <path d="M1.5 12H4m-1-1 1 1-1 1M22.5 12H20m1-1-1 1 1 1" {...s} />
    </>
  ),
  convert: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="2.5" {...s} />
      <rect x="10" y="10" width="11" height="11" rx="2.5" {...s} />
      <path
        d="M17 3.5a3.5 3.5 0 0 1 3.5 3.5M19 5.5l1.5 1.5L22 5.5M7 20.5A3.5 3.5 0 0 1 3.5 17M5 18.5 3.5 17 2 18.5"
        {...s}
      />
    </>
  ),
  resize: (
    <>
      <path d="M7 2v15h15M2 7h15v15" {...s} />
      <path d="m11 13 3-3" {...s} />
    </>
  ),
  'image-to-text': (
    <>
      <path
        d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M3 16v2.5A2.5 2.5 0 0 0 5.5 21H8M16 21h2.5a2.5 2.5 0 0 0 2.5-2.5V16"
        {...s}
      />
      <path d="M8 9V7.5h8V9M12 7.5v9M10 16.5h4" {...s} />
    </>
  ),
  'image-watermark': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" {...s} />
      <path d="m3.5 16 4.5-5 4 4" {...s} />
      <path d="M13 16.5h5.5M15 13.5h3.5" {...s} />
      <circle cx="15.5" cy="8.5" r="1.4" {...s} />
    </>
  ),
  screenshot: (
    <>
      <rect x="2.5" y="3" width="19" height="18" rx="3" {...s} />
      <rect x="6" y="7" width="12" height="10" rx="1.5" {...s} />
      <path d="M6 9.5h12" {...s} />
    </>
  ),
  favicon: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="3" {...s} />
      <rect x="16" y="9" width="5" height="5" rx="1.5" {...s} />
      <rect x="16" y="16" width="3" height="3" rx="1" {...s} />
      <path d="M6.5 9.5 8 7l1.5 2.5L12 11H5Z" {...s} />
    </>
  ),
  'images-to-gif': (
    <>
      <rect x="4" y="4" width="13" height="16" rx="2" {...s} />
      <path d="M7 4V2.5M10.5 4V2.5M14 4V2.5" {...s} />
      <circle cx="10.5" cy="11" r="2.5" {...s} />
      <path d="M7 16.5h7M20 8v8" {...s} />
    </>
  ),
  palette: (
    <>
      <path
        d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-.8-1.6-.8-2.6c0-1 .8-1.9 2-1.9H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3Z"
        {...s}
      />
      <circle cx="7.5" cy="11" r="1.3" {...s} />
      <circle cx="10" cy="7" r="1.3" {...s} />
      <circle cx="15" cy="7.5" r="1.3" {...s} />
    </>
  ),
  collage: (
    <>
      <rect x="3" y="3" width="10" height="12" rx="2" {...s} />
      <rect x="16" y="3" width="5" height="7" rx="1.5" {...s} />
      <rect x="3" y="18" width="10" height="3" rx="1.2" {...s} />
      <rect x="16" y="13" width="5" height="8" rx="1.5" {...s} />
      <path d="m3.5 12.5 3.5-4 5.5 5.5" {...s} />
    </>
  ),
  'qr-code': (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" {...s} />
      <rect x="14" y="3" width="7" height="7" rx="1.5" {...s} />
      <rect x="3" y="14" width="7" height="7" rx="1.5" {...s} />
      <path d="M14 14h3v3M21 14v3M14 21v-.5M17.5 21H21v-.5" {...s} />
    </>
  ),
  exif: (
    <>
      <path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10Z" {...s} />
      <circle cx="12" cy="11" r="2.2" {...s} />
      <path d="M4 4l16 16" {...s} />
    </>
  ),
};

/** Line icon for a tool, drawn to match the promise strip icons. */
export function ToolIcon({ id, className = '' }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {ICONS[id] ?? page(6.5, 5)}
    </svg>
  );
}
