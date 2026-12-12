import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHARED_CACHE, type LaunchQueue } from '../../lib/incoming';
import { HeroDrop } from './HeroDrop';
import { PageDrop } from './PageDrop';

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

function home(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PageDrop>
        <HeroDrop id="start" />
      </PageDrop>
      <Where />
    </MemoryRouter>,
  );
}

/** One shared PDF waiting in the cache, as sw.js leaves it. */
function stubSharedCache() {
  const response = new Response('%PDF-1.7', {
    headers: { 'Content-Type': 'application/pdf', 'X-File-Name': 'lease%20draft.pdf' },
  });
  let present = true;
  vi.stubGlobal('caches', {
    has: async (name: string) => present && name === SHARED_CACHE,
    open: async () => ({
      keys: async () => [new Request('https://x.test/pdfpip/shared/0')],
      match: async () => response.clone(),
    }),
    delete: async () => {
      present = false;
      return true;
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as { launchQueue?: unknown }).launchQueue;
});

describe('files from another app', () => {
  it('a shared PDF lands in the hero with its tools, and the address is tidied', async () => {
    stubSharedCache();
    home('/?shared');
    expect(await screen.findByText('What should we do with it?')).toBeInTheDocument();
    expect(screen.getByTestId('hero-drop-file')).toHaveTextContent('lease draft.pdf');
    expect(screen.getByTestId('hero-arrival')).toHaveTextContent('Shared from another app');
    expect(screen.getByRole('button', { name: /Compress PDF/ })).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/));
  });

  it('an empty share just shows the drop area', async () => {
    vi.stubGlobal('caches', { has: async () => false });
    home('/?shared');
    await vi.waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/));
    expect(screen.queryByText('What should we do with it?')).not.toBeInTheDocument();
  });

  it('files opened with the installed app land too, and say so', async () => {
    let consumer: Parameters<LaunchQueue['setConsumer']>[0] = () => {};
    (window as { launchQueue?: LaunchQueue }).launchQueue = {
      setConsumer: (c) => {
        consumer = c;
      },
    };
    home();
    await act(async () => {
      consumer({
        files: [
          {
            kind: 'file',
            getFile: async () => new File(['x'], 'beach.jpg', { type: 'image/jpeg' }),
          },
        ],
      });
    });
    expect(await screen.findByTestId('hero-arrival')).toHaveTextContent('Opened with PDFPip');
    expect(screen.getByTestId('hero-drop-file')).toHaveTextContent('beach.jpg');
  });

  it('picking another file clears the tag', async () => {
    stubSharedCache();
    home('/?shared');
    await screen.findByTestId('hero-arrival');
    await act(async () => {
      screen.getByRole('button', { name: 'Pick another' }).click();
    });
    expect(screen.queryByTestId('hero-arrival')).not.toBeInTheDocument();
  });
});
