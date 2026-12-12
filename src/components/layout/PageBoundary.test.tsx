import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PageBoundary } from './PageBoundary';

let broken = true;
function Flaky() {
  if (broken) throw new Error('home broke');
  return <h1>Home</h1>;
}

function Missing(): never {
  throw new TypeError('Failed to fetch dynamically imported module: /pdfpip/assets/Faq.js');
}

describe('PageBoundary', () => {
  it('catches a broken page and can mount it again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <PageBoundary>
        <Flaky />
      </PageBoundary>,
    );
    expect(
      screen.getByRole('heading', { name: 'This page tripped over something' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Error: home broke');
    broken = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });

  it('reloads when the page could not be fetched', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    const onReload = vi.fn();
    render(
      <PageBoundary onReload={onReload}>
        <Missing />
      </PageBoundary>,
    );
    expect(screen.getByRole('heading', { name: 'This page did not load' })).toBeInTheDocument();
    expect(screen.queryByText('What broke')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReload).toHaveBeenCalledOnce();
    vi.mocked(console.error).mockRestore();
  });
});
