import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';

/**
 * The glass surface behind most content. With an `accent` it glows softly in
 * that colour on hover and focus; `size="panel"` is the roomier page-level version.
 */
const meta = {
  title: 'UI/Card',
  component: Card,
  args: { accent: 'violet', size: 'card' },
  argTypes: {
    accent: {
      control: 'select',
      options: [undefined, 'violet', 'coral', 'mint', 'sunshine', 'sky'],
    },
    size: { control: 'inline-radio', options: ['card', 'panel'] },
  },
  parameters: { controls: { include: ['accent', 'size'] } },
  render: (args) => (
    <Card {...args} tabIndex={0} className="max-w-sm">
      <h3 className="font-display text-xl font-bold">Merge PDF</h3>
      <p className="mt-2 text-sm text-muted">
        Join several PDFs into one, in the order you choose.
      </p>
    </Card>
  ),
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Panel: Story = { args: { size: 'panel', accent: undefined } };

export const Accents: Story = {
  render: (args) => (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
      {(['coral', 'mint', 'sky'] as const).map((accent) => (
        <Card key={accent} {...args} accent={accent} tabIndex={0}>
          <p className="font-display text-lg font-bold capitalize">{accent}</p>
          <p className="mt-1 text-sm text-muted">Hover or tab to me.</p>
        </Card>
      ))}
    </div>
  ),
};
