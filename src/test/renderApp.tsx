import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { ToastProvider } from '../components/ui';
import { I18nProvider, type Locale } from '../i18n';

/**
 * Renders the whole app at a given route. A language other than English needs
 * its wording loaded first (`await loadMessages(locale)`).
 */
export function renderApp(path = '/', locale: Locale = 'en') {
  return render(
    <I18nProvider initial={locale}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}
