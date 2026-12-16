import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { samplePdf, samplePng } from '../../stories/samples';
import { FileList } from './FileList';
import { moveItem, type QueuedFile } from './useFileQueue';

function LiveList({
  start,
  ...rest
}: { start: QueuedFile[] } & Omit<
  Parameters<typeof FileList>[0],
  'items' | 'onReorder' | 'onMove' | 'onRemove'
>) {
  const [items, setItems] = useState(start);
  return (
    <FileList
      {...rest}
      items={items}
      onReorder={setItems}
      onMove={(id, by) =>
        setItems((list) => {
          const from = list.findIndex((i) => i.id === id);
          return moveItem(list, from, from + by);
        })
      }
      onRemove={(id) => setItems((list) => list.filter((i) => i.id !== id))}
    />
  );
}

/**
 * Picked files as paper slips with a real first-page preview (drawn on this
 * device by pdf.js) and page counts. Drag, the arrow buttons or the keyboard
 * change the order; long lists fold up.
 */
const meta = {
  title: 'Files/FileList',
  component: LiveList,
  args: { accent: 'violet', ordered: true, kind: 'pdf', start: [] },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['accent', 'ordered'] } },
  decorators: [(Story) => <div className="mx-auto max-w-2xl">{Story()}</div>],
} satisfies Meta<typeof LiveList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pdfs: Story = {
  loaders: [
    async () => ({
      files: await Promise.all([
        samplePdf('Quarterly report.pdf', '#7c5cff', 12),
        samplePdf('Invoice 0042.pdf', '#ff6b8b', 1),
        samplePdf('Lease.pdf', '#3ddc97', 4),
      ]),
    }),
  ],
  render: (args, { loaded }) => (
    <LiveList
      {...args}
      start={(loaded.files as File[]).map((file, i) => ({ id: `p${i}`, file }))}
    />
  ),
};

export const Photos: Story = {
  args: { accent: 'mint', ordered: false, kind: 'image' },
  loaders: [
    async () => ({
      files: await Promise.all([
        samplePng('beach.png', '#4cc9f0'),
        samplePng('sunset.png', '#ffc857'),
        samplePng('garden.png', '#3ddc97'),
      ]),
    }),
  ],
  render: (args, { loaded }) => (
    <LiveList
      {...args}
      start={(loaded.files as File[]).map((file, i) => ({ id: `i${i}`, file }))}
    />
  ),
};
