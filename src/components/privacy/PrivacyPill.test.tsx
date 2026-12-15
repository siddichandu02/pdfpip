import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { __test } from '../../lib/netWatch';
import { PrivacyPill } from './PrivacyPill';

describe('PrivacyPill', () => {
  afterEach(() => __test.reset());

  it('shows a live zero and opens the full check', async () => {
    render(<PrivacyPill since={0} />);
    const pill = screen.getByRole('button', { name: /0 bytes sent/i });
    expect(pill).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(pill);
    expect(pill).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region', { name: 'Privacy check' })).toBeInTheDocument();
  });

  it('turns coral if anything goes to another site', () => {
    render(<PrivacyPill since={0} />);
    act(() => __test.record([{ name: 'https://elsewhere.example/x', startTime: 2 }]));
    expect(screen.getByRole('button', { name: /something was sent/i })).toBeInTheDocument();
  });
});

describe('PrivacyPill in another language', () => {
  afterEach(() => {
    __test.reset();
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('reads zero in Hindi and opens the check', async () => {
    await loadMessages('hi');
    render(
      <I18nProvider initial="hi">
        <PrivacyPill since={0} />
      </I18nProvider>,
    );
    const pill = screen.getByRole('button', { name: /0 बाइट भेजे गए/ });
    expect(pill).toHaveTextContent('अभी जांचा गया');
    await userEvent.click(pill);
    expect(screen.getByRole('region', { name: 'प्राइवेसी जांच' })).toBeInTheDocument();
  });

  it('turns coral in Spanish', async () => {
    await loadMessages('es');
    render(
      <I18nProvider initial="es">
        <PrivacyPill since={0} />
      </I18nProvider>,
    );
    act(() => __test.record([{ name: 'https://elsewhere.example/x', startTime: 2 }]));
    expect(screen.getByRole('button', { name: /Se envió algo/ })).toBeInTheDocument();
  });
});
