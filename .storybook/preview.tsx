import type { Decorator, Preview } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider, loadMessages, type Locale } from '../src/i18n';
import { ToastProvider } from '../src/components/ui';
import type { Theme } from '../src/theme/theme';
import { ThemeFrame } from './ThemeFrame';
import '../src/index.css';
import { pdfpipTheme } from './theme';

const withApp: Decorator = (Story, { globals }) => {
  const theme = (globals.theme ?? 'dark') as Theme;
  const locale = (globals.locale ?? 'en') as Locale;
  return (
    // Keyed by locale: the provider reads its starting language once.
    <I18nProvider key={locale} initial={locale}>
      <MemoryRouter>
        <ToastProvider>
          <ThemeFrame theme={theme}>
            <Story />
          </ThemeFrame>
        </ToastProvider>
      </MemoryRouter>
    </I18nProvider>
  );
};

const preview: Preview = {
  decorators: [withApp],
  // Spanish and Hindi load on demand in the app; fetch them before the story draws.
  loaders: [
    async ({ globals }) => {
      const locale = (globals.locale ?? 'en') as Locale;
      if (locale !== 'en') await loadMessages(locale);
      return {};
    },
  ],
  globalTypes: {
    theme: {
      description: 'Colour theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      description: 'Language',
      toolbar: {
        title: 'Language',
        icon: 'globe',
        items: [
          { value: 'en', title: 'English' },
          { value: 'es', title: 'Español' },
          { value: 'hi', title: 'हिन्दी' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'dark', locale: 'en' },
  parameters: {
    layout: 'fullscreen',
    controls: { expanded: true },
    backgrounds: { disable: true },
    docs: { toc: true, theme: pdfpipTheme },
  },
  tags: ['autodocs'],
};

export default preview;
