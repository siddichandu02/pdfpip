import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SizeHeadsUp } from './SizeHeadsUp';

const MB = 1024 * 1024;

describe('SizeHeadsUp', () => {
  it('says nothing for small files', () => {
    render(<SizeHeadsUp files={[{ name: 'a.jpg', size: 2 * MB }]} kind="image" memory={8} />);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('warns sooner on a phone with little memory', () => {
    const pile = [
      { name: 'a.pdf', size: 60 * MB },
      { name: 'b.pdf', size: 80 * MB },
    ];
    const { rerender } = render(<SizeHeadsUp files={pile} kind="pdf" memory={8} />);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    rerender(<SizeHeadsUp files={pile} kind="pdf" memory={2} />);
    expect(screen.getByRole('note')).toHaveTextContent(
      'That is 140 MB in all. If your browser runs out of memory, work through them in two or three smaller batches. This device has about 2 GB of memory.',
    );
  });
});
