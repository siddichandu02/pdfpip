import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it, vi } from 'vitest';
import { addedMessage } from './announce';
import { FileList } from './FileList';
import { handOff } from './handoff';
import { moveItem, useFileQueue } from './useFileQueue';

vi.mock('./preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async (f: File) =>
    f.name.endsWith('.jpg')
      ? { url: 'blob:photo', pages: null }
      : { url: null, pages: f.name.startsWith('one') ? 1 : 4 },
  ),
}));

const pdf = (name: string) => new File([new Uint8Array(2048)], name, { type: 'application/pdf' });

describe('moveItem', () => {
  it('moves and clamps', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, -5)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});

function Harness() {
  const q = useFileQueue();
  return (
    <MotionConfig reducedMotion="always">
      <button onClick={() => q.add([pdf('one.pdf'), pdf('two.pdf'), pdf('three.pdf')])}>add</button>
      <button onClick={() => q.add(Array.from({ length: 9 }, (_, i) => pdf(`p${i + 1}.pdf`)))}>
        add many
      </button>
      <FileList
        noun="PDFs"
        items={q.items}
        accent="violet"
        onReorder={q.setItems}
        onMove={q.move}
        onRemove={q.remove}
      />
    </MotionConfig>
  );
}

const names = () =>
  screen
    .getAllByTestId('file-row')
    .map((row) => row.querySelector('p[title]')?.getAttribute('title'));

describe('addedMessage', () => {
  it('names one file and counts several', () => {
    expect(addedMessage(['a.pdf'], 1, 'PDFs')).toBe('a.pdf added. 1 PDF in the list.');
    expect(addedMessage(['a.pdf', 'b.pdf'], 5, 'PDFs')).toBe('2 PDFs added. 5 PDFs in the list.');
    expect(addedMessage([], 2)).toBe('');
  });
});

describe('FileList', () => {
  it('announces files as they are added', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    expect(screen.getByRole('status')).toHaveTextContent('3 PDFs added. 3 PDFs in the list.');
    await user.click(screen.getByRole('button', { name: 'Remove two.pdf' }));
    expect(screen.getByRole('status')).toHaveTextContent('two.pdf removed.');
  });

  it('shows size and page count for each file', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    expect(names()).toEqual(['one.pdf', 'two.pdf', 'three.pdf']);
    expect(await screen.findByText('2 KB, 1 page')).toBeInTheDocument();
    expect(screen.getAllByText('2 KB, 4 pages')).toHaveLength(2);
  });

  it('shows the pixel size of a photo once its thumbnail loads', async () => {
    const photo = new File([new Uint8Array(2048)], 'beach.jpg', { type: 'image/jpeg' });
    const { container } = render(
      <FileList
        noun="images"
        items={[{ id: 'a', file: photo }]}
        accent="mint"
        onReorder={() => {}}
        onMove={() => {}}
        onRemove={() => {}}
      />,
    );
    const img = await waitFor(() => {
      const el = container.querySelector('img');
      expect(el).not.toBeNull();
      return el as HTMLImageElement;
    });
    expect(screen.getByText('2 KB')).toBeInTheDocument();
    Object.defineProperty(img, 'naturalWidth', { value: 4032 });
    Object.defineProperty(img, 'naturalHeight', { value: 3024 });
    act(() => {
      img.dispatchEvent(new Event('load'));
    });
    expect(screen.getByText('2 KB, 4032 × 3024')).toBeInTheDocument();
  });

  it('moves files with buttons and announces it', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    expect(screen.getByRole('button', { name: 'Move one.pdf up' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move one.pdf down' }));
    expect(names()).toEqual(['two.pdf', 'one.pdf', 'three.pdf']);
    expect(screen.getByRole('status')).toHaveTextContent('one.pdf moved to position 2 of 3.');
  });

  it('flashes only the slip that was moved', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    expect(screen.queryByTestId('slip-flash')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Move three.pdf up' }));
    const flashes = screen.getAllByTestId('slip-flash');
    expect(flashes).toHaveLength(1);
    expect(flashes[0]?.closest('[data-testid="file-row"]')).toHaveTextContent('three.pdf');
  });

  it('moves files with arrow keys on the grip', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    screen.getByRole('button', { name: /reorder three\.pdf/i }).focus();
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(names()).toEqual(['three.pdf', 'one.pdf', 'two.pdf']);
  });

  it('removes a file', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    await user.click(screen.getByRole('button', { name: 'Remove two.pdf' }));
    await waitFor(() => expect(names()).toEqual(['one.pdf', 'three.pdf']));
    expect(screen.getByRole('status')).toHaveTextContent('two.pdf removed.');
  });

  it('numbers files in order', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    const rows = screen.getAllByTestId('file-row');
    expect(within(rows[2] as HTMLElement).getByText('3.')).toBeInTheDocument();
  });
});

describe('FileList fold', () => {
  it('leaves short lists open', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add'));
    expect(screen.queryByTestId('fold-toggle')).toBeNull();
  });

  it('folds a long list and opens it again', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add many'));
    expect(names()).toEqual(['p1.pdf', 'p2.pdf', 'p3.pdf', 'p4.pdf', 'p5.pdf']);
    const toggle = screen.getByRole('button', { name: /4 more PDFs/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(names()).toHaveLength(9);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Show fewer' }));
    await waitFor(() => expect(names()).toHaveLength(5));
  });

  it('opens when a slip is moved past the fold', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add many'));
    await user.click(screen.getByRole('button', { name: 'Move p5.pdf down' }));
    expect(names()).toHaveLength(9);
    expect(names()[5]).toBe('p5.pdf');
  });

  it('shows every file again once the list is short', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('add many'));
    await user.click(screen.getByRole('button', { name: 'Remove p2.pdf' }));
    // 8 left is short enough to show in full, hidden files included.
    await waitFor(() => expect(names()).toHaveLength(8));
    expect(names()).not.toContain('p2.pdf');
    expect(screen.queryByTestId('fold-toggle')).toBeNull();
  });
});

describe('useFileQueue', () => {
  it('adds, moves, removes and clears', () => {
    const { result } = renderHook(() => useFileQueue());
    act(() => result.current.add([pdf('a.pdf'), pdf('b.pdf')]));
    const [a] = result.current.items;
    act(() => result.current.move(a?.id ?? '', 1));
    expect(result.current.items.map((i) => i.file.name)).toEqual(['b.pdf', 'a.pdf']);
    act(() => result.current.remove(a?.id ?? ''));
    expect(result.current.items).toHaveLength(1);
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });

  it('starts with files handed over for its tool, once', () => {
    handOff('merge', [pdf('a.pdf'), pdf('b.pdf')]);
    expect(renderHook(() => useFileQueue('split')).result.current.items).toEqual([]);
    const first = renderHook(() => useFileQueue('merge'));
    expect(first.result.current.items.map((i) => i.file.name)).toEqual(['a.pdf', 'b.pdf']);
    // Taken on mount, so coming back to the page starts empty.
    expect(renderHook(() => useFileQueue('merge')).result.current.items).toEqual([]);
  });
});
