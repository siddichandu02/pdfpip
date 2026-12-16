import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DropZone } from './DropZone';
import { IMAGE_RULES, PDF_RULES, type Rejection } from './validate';

/**
 * A sheet of paper to drop files on, in the tool's colour. Click, Enter or
 * Space opens the picker; files that don't fit the rules are explained right
 * under the sheet. Pip peeks over the edge while something is dragged over it.
 */
const meta = {
  title: 'Files/DropZone',
  component: DropZone,
  args: { rules: PDF_RULES, accent: 'violet', onFiles: () => {} },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['accent', 'compact'] } },
  decorators: [(Story) => <div className="mx-auto max-w-2xl">{Story()}</div>],
} satisfies Meta<typeof DropZone>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pdfs: Story = {};

/** Image tools show a little photo on the top sheet. */
export const Photos: Story = { args: { rules: IMAGE_RULES, accent: 'mint' } };

/** The slim "add more" strip shown once some files are in. */
export const Compact: Story = { args: { compact: true, existingCount: 3 } };

export const LeftOut: Story = {
  render: function Render(args) {
    const [rejected, setRejected] = useState<Rejection[]>([
      { name: 'holiday.mov', reason: 'type', message: 'holiday.mov is not a PDF.' },
    ]);
    return <DropZone {...args} rejected={rejected} onRejectedChange={setRejected} />;
  },
};
