import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Pip } from '../pip/Pip';
import { pipFor } from '../result/panel';
import type { Accent } from '../ui/accent';

interface BrowserTooOldProps {
  toolName: string;
  accent: Accent;
}

const FIXES = [
  'On an iPhone or iPad: Settings, General, Software Update.',
  'On a Mac: update macOS, which brings a newer Safari.',
  'Or open this page in Chrome, Firefox or Edge.',
];

/**
 * Shown in place of a photo tool when the browser has no worker canvas
 * (Safari before 16.4). Without it the tool would wait forever, so say so
 * up front and point to the fix. PDF tools that don't redraw photos still work.
 */
export function BrowserTooOld({ toolName, accent }: BrowserTooOldProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-testid="browser-too-old"
      className="relative mt-10 grid gap-5 overflow-hidden rounded-panel border border-sunshine/40 bg-surface p-5 shadow-soft backdrop-blur-xl sm:grid-cols-[auto_1fr] sm:gap-7 sm:p-7"
    >
      <div className="mx-auto w-24 self-start sm:mx-0 sm:w-28">
        <Pip pose="puzzled" accent={pipFor(accent)} className="w-full" />
      </div>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-2xl font-bold tracking-tight text-balance">
          This browser can't redraw photos yet
        </h2>
        <p className="mt-2 text-muted">
          {toolName} redraws each picture right here on your device, and that needs a newer browser
          (Safari 16.4 or later). Nothing was sent anywhere. To use it:
        </p>
        <ul className="mt-4 grid gap-2 text-sm">
          {FIXES.map((fix) => (
            <li key={fix} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-1.5 size-2 shrink-0 rotate-45 rounded-[2px] bg-sunshine"
              />
              <span>{fix}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm">
          <Link
            to="/"
            className="font-semibold underline decoration-violet/60 decoration-2 underline-offset-4 hover:decoration-violet"
          >
            See the other tools
          </Link>
          <span className="text-muted">: Merge, Split, Rotate and Sign work in this browser.</span>
        </p>
      </div>
    </section>
  );
}
