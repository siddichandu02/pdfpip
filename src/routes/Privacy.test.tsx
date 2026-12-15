import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadMessages } from '../i18n/load';
import { renderApp } from '../test/renderApp';

describe('privacy page', () => {
  beforeEach(() => localStorage.clear());

  it('explains the trip a file takes and shows the live check', async () => {
    renderApp('/privacy');
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'We never see your files.' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    const diagram = screen.getByTestId('privacy-diagram');
    expect(
      within(diagram)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringMatching(/^Your file/),
      expect.stringMatching(/^This tab/),
      expect.stringMatching(/^Your processor/),
      expect.stringMatching(/^Downloads/),
    ]);
    expect(diagram).toHaveAccessibleName(/nothing goes back/i);
    expect(screen.getByRole('region', { name: 'Privacy check' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'About this site' });
    expect(within(nav).getByRole('link', { name: 'Privacy' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('draws the trip in Hindi', async () => {
    await loadMessages('hi');
    renderApp('/privacy', 'hi');
    const diagram = await screen.findByTestId('privacy-diagram', {}, { timeout: 5000 });
    expect(
      within(diagram)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringMatching(/^आपकी फ़ाइल/),
      expect.stringMatching(/^यह टैब/),
      expect.stringMatching(/^आपका प्रोसेसर/),
      expect.stringMatching(/^डाउनलोड/),
    ]);
    expect(within(diagram).getByText('आपका डिवाइस')).toBeInTheDocument();
    expect(diagram).toHaveAccessibleName(/वापस कुछ नहीं जाता/);
    document.documentElement.lang = 'en';
  });

  it('lists saved settings and forgets them', async () => {
    localStorage.setItem('pdfpip:sound', 'on');
    localStorage.setItem('pdfpip:recent-tools', '["merge"]');
    renderApp('/privacy');
    const list = await screen.findByTestId('saved-settings', {}, { timeout: 5000 });
    expect(list).toHaveTextContent('Sound effects on');
    expect(list).toHaveTextContent('Tools you opened lately');
    await userEvent.click(screen.getByRole('button', { name: 'Forget my settings' }));
    expect(localStorage.getItem('pdfpip:sound')).toBeNull();
    expect(localStorage.getItem('pdfpip:recent-tools')).toBeNull();
    expect(await screen.findByText('Forgot 2 settings')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Forget my settings' })).toBeDisabled();
  });
});
