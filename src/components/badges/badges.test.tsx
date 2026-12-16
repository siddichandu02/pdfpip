import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages, type Locale } from '../../i18n';
import { readBadges } from '../../lib/badges';
import { DoneCard } from '../result/DoneCard';
import { ToolIdContext } from './useBadges';

const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });

function finish(tool: string | null, locale: Locale = 'en') {
  return render(
    <I18nProvider initial={locale}>
      <MemoryRouter>
        <MotionConfig reducedMotion="always">
          <ToolIdContext.Provider value={tool}>
            <DoneCard
              accent="violet"
              title="Your PDF is ready"
              fileName="a.pdf"
              blob={blob}
              details="Done."
            />
          </ToolIdContext.Provider>
        </MotionConfig>
      </MemoryRouter>
    </I18nProvider>,
  );
}

beforeEach(() => {
  // Midday, so the late night badge stays out of these tests.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 12) });
  localStorage.clear();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:result');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('badges on the done card', () => {
  it('shows the badges a first merge earns, once', async () => {
    const first = finish('merge');
    const news = await screen.findByTestId('badge-news');
    expect(news).toHaveTextContent('New badges');
    expect(news).toHaveTextContent('First fold, Glued together');
    expect(screen.getByRole('link', { name: 'See all badges' })).toHaveAttribute(
      'href',
      '/about#badges',
    );
    expect(readBadges().done).toBe(1);
    first.unmount();

    finish('merge');
    expect(await screen.findByRole('heading', { name: 'Your PDF is ready' })).toBeInTheDocument();
    expect(screen.queryByTestId('badge-news')).not.toBeInTheDocument();
    expect(readBadges().done).toBe(2);
  });

  it('counts nothing outside a tool page', async () => {
    finish(null);
    expect(await screen.findByRole('heading', { name: 'Your PDF is ready' })).toBeInTheDocument();
    expect(screen.queryByTestId('badge-news')).not.toBeInTheDocument();
    expect(readBadges().done).toBe(0);
  });

  it('names the badge in Spanish', async () => {
    await loadMessages('es');
    finish('split', 'es');
    const news = await screen.findByTestId('badge-news');
    expect(news).toHaveTextContent('Insignia nueva');
    expect(news).toHaveTextContent('Primer pliegue');
  });
});
