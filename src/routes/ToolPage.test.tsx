import { screen } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { renderApp } from '../test/renderApp';

describe('tool page on an old browser', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('explains why a photo tool cannot run without a worker canvas', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    renderApp('/tools/resize');
    expect(
      await screen.findByRole(
        'heading',
        { name: "This browser can't redraw photos yet" },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See the other tools' })).toHaveAttribute('href', '/');
    expect(screen.queryByTestId('file-input')).not.toBeInTheDocument();
  });

  it('shows the tool when the browser can redraw photos', async () => {
    vi.stubGlobal('OffscreenCanvas', function OffscreenCanvas() {});
    vi.stubGlobal('createImageBitmap', () => Promise.resolve());
    renderApp('/tools/resize');
    expect(await screen.findByTestId('file-input', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByTestId('browser-too-old')).not.toBeInTheDocument();
  });

  it('keeps PDF tools that never redraw photos', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    renderApp('/tools/merge');
    expect(await screen.findByTestId('file-input', {}, { timeout: 5000 })).toBeInTheDocument();
  });
});
