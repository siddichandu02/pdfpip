import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTool } from '../../tools';
import type { QrLogo } from './logo';
import { QrTool } from './QrTool';

// Drawing itself is checked in the browser tests.
vi.mock('./drawQr', () => ({
  paintQr: vi.fn(),
  shootQr: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
  drawQr: vi.fn(),
}));
vi.mock('./QrPreview', () => ({
  QrPreview: ({ label }: { label?: string }) =>
    label ? <div role="img" aria-label={label} /> : null,
}));

vi.stubGlobal(
  'Worker',
  class {
    postMessage() {}
    terminate() {}
  },
);

const tool = getTool('qr-code');
if (!tool) throw new Error('no tool');
const logo: QrLogo = {
  name: 'fox.png',
  dataUrl: 'data:image/png;base64,AA',
  aspect: 1,
  image: new Image(),
};
const makeButton = () => screen.getByRole('button', { name: 'Make QR code' });

describe('QrTool', () => {
  beforeEach(() => vi.clearAllMocks());

  it('waits for words, shows the full link and lets you make the code', async () => {
    const user = userEvent.setup();
    render(<QrTool tool={tool} />);
    expect(makeButton()).toBeDisabled();
    expect(screen.getByText('Your code builds itself here as you type')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Link' }), 'example.com');
    expect(screen.getByText('Opens https://example.com')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code for your link' })).toBeInTheDocument();
    expect(screen.getByText(/Print it at least 2 cm wide/)).toBeInTheDocument();
    expect(makeButton()).toBeEnabled();
  });

  it('explains a bad link and keeps each kind of content when switching', async () => {
    const user = userEvent.setup();
    render(<QrTool tool={tool} />);
    await user.type(screen.getByRole('textbox', { name: 'Link' }), 'two words');
    expect(screen.getByText(/can’t have spaces/)).toBeInTheDocument();
    expect(makeButton()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Wi-Fi' }));
    await user.type(screen.getByRole('textbox', { name: 'Network name' }), 'Home');
    await user.click(screen.getByRole('radio', { name: 'No password' }));
    expect(screen.queryByRole('textbox', { name: 'Password' })).not.toBeInTheDocument();
    expect(makeButton()).toBeEnabled();
    await user.click(screen.getByRole('radio', { name: 'Link' }));
    expect(screen.getByRole('textbox', { name: 'Link' })).toHaveValue('two words');
  });

  it('adds and removes a logo, and says when one will not open', async () => {
    const user = userEvent.setup();
    const readLogo = vi.fn().mockResolvedValueOnce(logo).mockRejectedValueOnce(new Error('bad'));
    render(<QrTool tool={tool} readLogo={readLogo} />);
    const input = screen.getByTestId('qr-logo-input');
    await user.upload(input, new File(['x'], 'fox.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Remove logo' }));
    const add = screen.getByRole('button', { name: 'Add a logo' });
    expect(add).toHaveFocus();
    await user.upload(input, new File(['x'], 'bad.png', { type: 'image/png' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('bad.png'));
  });
});
