import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PipCompare } from './PipCompare';

describe('PipCompare', () => {
  it('shows the flat Pip and switches accent', async () => {
    render(<PipCompare />);
    expect(screen.getByRole('heading', { name: '2D and 3D side by side' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Flat Pip in coral' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'mint' }));
    expect(screen.getByRole('button', { name: 'mint' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: 'Flat Pip in mint' })).toBeInTheDocument();
  });

  it('picks a density and says when 3D is not available', async () => {
    render(<PipCompare />);
    const density = screen.getByRole('group', { name: 'Density' });
    expect(density.querySelector('[aria-pressed="true"]')).toHaveTextContent('Screen');
    await userEvent.click(screen.getByRole('button', { name: '2x' }));
    expect(screen.getByRole('button', { name: '2x' })).toHaveAttribute('aria-pressed', 'true');
    // The test DOM has no WebGL.
    expect(screen.getByText('This browser cannot draw 3D.')).toBeInTheDocument();
  });
});
