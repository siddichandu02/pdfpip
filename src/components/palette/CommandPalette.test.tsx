import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, vi } from 'vitest';
import {
  listenForInstall,
  remindLater,
  resetInstall,
  type InstallPromptEvent,
} from '../../offline/install';
import { resetSoundForTests } from '../../lib/sound';
import { TOOLS } from '../../tools';
import { renderApp } from '../../test/renderApp';
import { rememberTool, resetRecentCache } from './recent';
import { closeOverlay } from './store';

// The sheet is its own lazy chunk. Compile it once up front, with its own
// time limit, so a busy machine does not eat into the first test's.
beforeAll(async () => {
  await import('./CommandPalette');
}, 60_000);

beforeEach(() => {
  localStorage.clear();
  resetRecentCache();
  act(() => closeOverlay());
});

const palette = () => screen.getByRole('dialog', { name: /search tools and actions/i });
const options = () => within(palette()).getAllByRole('option');
const selected = () => options().find((o) => o.getAttribute('aria-selected') === 'true');

describe('command palette', () => {
  it('opens with Ctrl+K, lists every tool and closes with Escape', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    // The sheet's code loads on first use.
    await screen.findByRole('dialog', {}, { timeout: 12_000 });
    const input = within(palette()).getByRole('combobox');
    expect(input).toHaveFocus();
    expect(options().filter((o) => o.dataset.group === 'Tools')).toHaveLength(TOOLS.length);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens from the header button and hands focus back on close', async () => {
    const user = userEvent.setup();
    renderApp('/');
    const button = screen.getByRole('button', { name: 'Search tools' });
    await user.click(button);
    expect(palette()).toBeInTheDocument();
    await user.keyboard('{Control>}k{/Control}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  it('ranks matches, moves with arrows and opens the tool on Enter', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('passport');
    expect(options()).toHaveLength(1);
    expect(selected()).toHaveTextContent('Resize and crop');
    await user.clear(within(palette()).getByRole('combobox'));
    await user.keyboard('compress');
    expect(selected()).toHaveTextContent('Compress PDF');
    await user.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('Compress image');
    const input = within(palette()).getByRole('combobox');
    expect(input).toHaveAttribute('aria-activedescendant', selected()?.id);
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 1, name: 'Compress image' })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('wraps around at both ends', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('{ArrowUp}');
    expect(selected()).toHaveTextContent(/^About/);
    await user.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('Merge PDF');
  });

  it('finds the pages about the site and opens one', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('cookies');
    const found = options();
    expect(found).toHaveLength(1);
    expect(found[0]).toHaveAttribute('data-group', 'Pages');
    expect(found[0]).toHaveTextContent(/^Privacy/);
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'We never see your files.' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
  });

  it('shows recent tools first', async () => {
    rememberTool('exif');
    rememberTool('sign');
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    const recent = options().filter((o) => o.dataset.group === 'Recent');
    expect(recent.map((o) => o.textContent)).toEqual([
      expect.stringContaining('Sign PDF'),
      expect.stringContaining('Remove EXIF'),
    ]);
    expect(within(palette()).getByText('Opened lately')).toBeInTheDocument();
    expect(options().filter((o) => o.dataset.group === 'Tools')).toHaveLength(TOOLS.length - 2);
  });

  it('remembers tools you open', async () => {
    const user = userEvent.setup();
    renderApp('/tools/split');
    await user.keyboard('{Control>}k{/Control}');
    expect(options()[0]).toHaveTextContent('Split PDF');
    expect(options()[0]).toHaveAttribute('data-group', 'Recent');
  });

  it('switches the theme from an action', async () => {
    const user = userEvent.setup();
    renderApp('/');
    const before = document.documentElement.dataset.theme;
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('theme{Enter}');
    expect(document.documentElement.dataset.theme).not.toBe(before);
  });

  it('turns sound effects on from an action', async () => {
    const user = userEvent.setup();
    localStorage.removeItem('pdfpip:sound');
    resetSoundForTests();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('sound effects{Enter}');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sound effects' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(localStorage.getItem('pdfpip:sound')).toBe('on');
    localStorage.removeItem('pdfpip:sound');
    resetSoundForTests();
  });

  it('says so when nothing matches', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');
    await user.keyboard('teleport');
    expect(within(palette()).queryAllByRole('option')).toHaveLength(0);
    expect(within(palette()).getByText(/nothing called “teleport” yet/i)).toBeInTheDocument();
  });

  it('opens a tool with a click', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Search tools' }));
    await user.click(within(palette()).getByRole('option', { name: /merge pdf/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Merge PDF' })).toBeVisible();
  });
});

describe('shortcuts sheet', () => {
  it('opens with ? and lists the keys', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('?');
    const sheet = await screen.findByRole(
      'dialog',
      { name: 'Keyboard shortcuts' },
      { timeout: 5000 },
    );
    expect(within(sheet).getByText('Search tools and actions')).toBeInTheDocument();
    expect(within(sheet).getByText('Turn right')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('does not open while typing in a field', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('searchbox', { name: /search tools/i }));
    await user.keyboard('?');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens from the palette and hands focus back to the opener', async () => {
    const user = userEvent.setup();
    renderApp('/');
    const button = screen.getByRole('button', { name: 'Search tools' });
    await user.click(button);
    await user.keyboard('shortcuts{Enter}');
    expect(
      await screen.findByRole('dialog', { name: 'Keyboard shortcuts' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  it('keeps Tab inside the sheet', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('?');
    const sheet = within(screen.getByRole('dialog'));
    const close = sheet.getByRole('button', { name: 'Close' });
    const list = sheet.getByRole('region', { name: 'Shortcut list' });
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    expect(list).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
  });
});

describe('install from the palette', () => {
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

  beforeEach(() => resetInstall());
  afterEach(() => vi.restoreAllMocks());

  it('has no install action when the browser offers none', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}install');
    expect(within(palette()).queryByRole('option', { name: /install/i })).toBeNull();
  });

  it('shows the browser dialog, even after "Not now"', async () => {
    const target = new EventTarget() as Window;
    listenForInstall(target);
    const e = new Event('beforeinstallprompt') as InstallPromptEvent;
    e.prompt = vi.fn(async () => {});
    e.userChoice = Promise.resolve({ outcome: 'accepted' as const });
    target.dispatchEvent(e);
    remindLater();
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}install');
    expect(selected()).toHaveTextContent('Install the app');
    await user.keyboard('{Enter}');
    expect(e.prompt).toHaveBeenCalled();
    expect(await screen.findByText('Added to your apps')).toBeInTheDocument();
  });

  it('shows the two Safari steps on an iPhone', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    listenForInstall(new EventTarget() as Window);
    const user = userEvent.setup();
    renderApp('/');
    await user.keyboard('{Control>}k{/Control}home screen{Enter}');
    const sheet = await screen.findByRole(
      'dialog',
      { name: 'Add to Home Screen' },
      { timeout: 5000 },
    );
    expect(within(sheet).getByTestId('install-steps')).toHaveTextContent('Add to Home Screen');
    await user.click(within(sheet).getByRole('button', { name: 'Got it' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
