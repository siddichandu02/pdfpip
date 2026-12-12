import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CrashDetails } from './CrashDetails';
import { crashReport } from './crashReport';

describe('crashReport', () => {
  it('names the place, the version and the error', () => {
    const err = new RangeError('Invalid array length');
    err.stack = 'RangeError: Invalid array length\n    at a (x.js:1:2)\n    at b (y.js:3:4)';
    const text = crashReport('Split PDF', err).split('\n');
    expect(text[0]).toMatch(/^Split PDF, version \d+\.\d+\.\d+/);
    expect(text[1]).toBe('RangeError: Invalid array length');
    expect(text.slice(2)).toEqual(['at a (x.js:1:2)', 'at b (y.js:3:4)']);
  });

  it('copes with things that are not errors', () => {
    expect(crashReport('Home', 'odd')).toContain('Error: odd');
  });
});

describe('CrashDetails', () => {
  it('copies the details on request', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<CrashDetails where="Rotate PDF" error={new Error('boom')} />);
    await user.click(screen.getByText('What broke'));
    await user.click(screen.getByRole('button', { name: 'Copy details' }));
    expect(write).toHaveBeenCalledWith(expect.stringContaining('Error: boom'));
    expect(screen.getByText(/^Copied\./)).toBeInTheDocument();
  });

  it('says so when copying is not allowed', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(<CrashDetails where="Rotate PDF" error={new Error('boom')} />);
    await user.click(screen.getByRole('button', { name: 'Copy details' }));
    expect(await screen.findByText(/Could not copy/)).toBeInTheDocument();
  });
});
