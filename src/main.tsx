import { StrictMode, startTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { I18nProvider, initialLocale, loadMessages } from './i18n';
import { ToastProvider } from './components/ui';
import './index.css';
import { listenForInstall } from './offline/install';
import { startOffline } from './offline/offline';
import { migrateStorageKeys } from './lib/storageKeys';
import { prefetchTool, toolInHash } from './routes/toolLoaders';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

migrateStorageKeys();
listenForInstall();

// Opened straight on a tool? Start fetching its code now instead of after the
// first render, so the two happen side by side.
const firstTool = toolInHash(window.location.hash);
if (firstTool) prefetchTool(firstTool);
if (import.meta.env.PROD) {
  // Keep a copy of the app on this device once the page has loaded, so it works offline.
  window.addEventListener('load', () => void startOffline());
}

// Hash URLs (#/tools/merge) work on GitHub Pages without a 404 redirect trick.
// The first render runs as a transition so React builds the page in small
// slices instead of one long task that keeps the browser from answering input.
// Someone who picked Spanish or Hindi gets that wording in the very first
// render; English is already in this bundle, so it starts right away.
const locale = initialLocale();
const start = () =>
  startTransition(() => {
    createRoot(root).render(
      <StrictMode>
        <I18nProvider initial={locale}>
          <HashRouter>
            <ToastProvider>
              <App />
            </ToastProvider>
          </HashRouter>
        </I18nProvider>
      </StrictMode>,
    );
  });
if (locale === 'en') start();
else loadMessages(locale).then(start, start);
