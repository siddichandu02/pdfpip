import { useEffect, type ReactNode } from 'react';
import { applyTheme, type Theme } from '../src/theme/theme';

/** Sets <html data-theme> the same way the app does, so every token follows. */
export function ThemeFrame({ theme, children }: { theme: Theme; children: ReactNode }) {
  useEffect(() => applyTheme(theme), [theme]);
  return <div className="min-h-full bg-canvas p-6 font-sans text-fg">{children}</div>;
}
