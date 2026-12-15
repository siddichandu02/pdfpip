import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { __test } from '../../lib/netWatch';
import { resetOffline, startOffline } from '../../offline/offline';
import { PrivacyProof } from './PrivacyProof';

const setOnline = (value: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
};

describe('PrivacyProof', () => {
  afterEach(() => {
    __test.reset();
    resetOffline();
    setOnline(true);
  });

  it('reads zero while every request is to this site', () => {
    render(<PrivacyProof />);
    act(() =>
      __test.record([
        { name: '/pdfpip/assets/merge.worker-abc.js', startTime: 1, transferSize: 2048 },
      ]),
    );
    expect(screen.getByTestId('bytes-sent')).toHaveTextContent(/^0$/);
    expect(screen.getByTestId('privacy-proof')).toHaveAttribute('data-clean', 'true');
    expect(screen.getByTestId('last-request')).toHaveTextContent(
      'Last request: merge.worker-abc.js, from this site',
    );
  });

  it('names any other site in coral, it never hides one', () => {
    render(<PrivacyProof />);
    act(() =>
      __test.record([
        { name: 'https://tracker.example.com/p.gif', startTime: 1, transferSize: 43 },
      ]),
    );
    expect(screen.getByTestId('privacy-proof')).toHaveAttribute('data-clean', 'false');
    expect(screen.getByTestId('bytes-sent')).toHaveTextContent('43 B');
    expect(screen.getByText(/requests to tracker.example.com/i)).toBeInTheDocument();
  });

  it('only counts requests after `since`', () => {
    render(<PrivacyProof since={100} scope="tool" />);
    act(() =>
      __test.record([{ name: 'https://old.example.com/x', startTime: 5, transferSize: 9 }]),
    );
    expect(screen.getByTestId('privacy-proof')).toHaveAttribute('data-clean', 'true');
    expect(screen.getByText(/nothing has been loaded by this tool/i)).toBeInTheDocument();
  });

  it('notices when the connection drops', async () => {
    render(<PrivacyProof />);
    expect(screen.getByTestId('offline-tip')).toHaveTextContent(/turn off your wi-fi/i);
    act(() => setOnline(false));
    expect(await screen.findByText(/you're offline/i)).toBeInTheDocument();
  });

  it('says when the tools are saved on this device', async () => {
    render(<PrivacyProof />);
    expect(screen.queryByTestId('saved-copy')).toBeNull();
    const worker = Object.assign(new EventTarget(), { state: 'installing' as ServiceWorkerState });
    const sw = {
      controller: null,
      register: async () => ({ installing: worker }),
    } as unknown as ServiceWorkerContainer;
    await act(() => startOffline(sw, '/sw.js'));
    expect(screen.getByTestId('saved-copy')).toHaveTextContent(/saving the tools/i);
    act(() => {
      worker.state = 'activated';
      worker.dispatchEvent(new Event('statechange'));
    });
    expect(screen.getByTestId('saved-copy')).toHaveTextContent(/saved on this device/i);
  });
});

describe('PrivacyProof in another language', () => {
  afterEach(() => {
    __test.reset();
    setOnline(true);
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('reads the check out in Spanish', async () => {
    await loadMessages('es');
    render(
      <I18nProvider initial="es">
        <PrivacyProof since={0} scope="tool" />
      </I18nProvider>,
    );
    act(() =>
      __test.record([
        { name: '/pdfpip/assets/merge.worker-abc.js', startTime: 1, transferSize: 2048 },
        { name: '/pdfpip/assets/pdf-lib-def.js', startTime: 2, transferSize: 2048 },
      ]),
    );
    expect(screen.getByRole('region', { name: 'Comprobación de privacidad' })).toBeVisible();
    expect(screen.getByText('bytes enviados a otros sitios')).toBeVisible();
    expect(screen.getByText('Comprobado en directo, sigue en cero')).toBeVisible();
    expect(
      screen.getByText(/^2 archivos \(.+\) llegaron de este sitio desde que abriste/),
    ).toBeVisible();
    expect(screen.getByTestId('last-request')).toHaveTextContent(
      'Última petición: pdf-lib-def.js, desde este sitio',
    );
    act(() => setOnline(false));
    expect(await screen.findByText(/^Estás sin conexión/)).toBeInTheDocument();
  });

  it('names another site in Hindi', async () => {
    await loadMessages('hi');
    render(
      <I18nProvider initial="hi">
        <PrivacyProof />
      </I18nProvider>,
    );
    act(() =>
      __test.record([
        { name: 'https://tracker.example.com/p.gif', startTime: 1, transferSize: 43 },
      ]),
    );
    expect(screen.getByText('tracker.example.com को अनुरोध')).toBeVisible();
    expect(screen.getByText('दूसरी साइटों को भेजे गए')).toBeVisible();
    expect(screen.getByTestId('last-request')).toHaveTextContent(
      'आख़िरी अनुरोध: p.gif, tracker.example.com को',
    );
  });
});
