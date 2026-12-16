import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Segmented, type SegmentedProps } from './Segmented';

type Level = 'light' | 'balanced' | 'strong';
const OPTIONS = [
  { id: 'light', label: 'Light' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'strong', label: 'Strong' },
] as const;

function Picker(props: Omit<SegmentedProps<Level>, 'value' | 'onChange'>) {
  const [value, setValue] = useState<Level>('balanced');
  return <Segmented {...props} value={value} onChange={setValue} />;
}

/**
 * A row of choices where exactly one is picked (a radio group underneath). The
 * picked one gets a sliding pill that hops when it lands. Arrow keys move the choice.
 */
const meta = {
  title: 'UI/Segmented',
  component: Picker,
  args: { legend: 'Compression', options: OPTIONS, accent: 'coral' },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['legend', 'accent', 'disabled', 'hint', 'hideLegend'] } },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof Picker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { hint: 'Strong makes the smallest file but pictures get softer.' },
};

export const Disabled: Story = {
  args: { disabled: true, hint: 'Add a file first.' },
};
