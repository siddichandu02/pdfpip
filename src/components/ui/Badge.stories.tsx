import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

/** A small pill for counts and status, e.g. "26 tools" or "Works offline". */
const meta = {
  title: 'UI/Badge',
  component: Badge,
  args: { children: 'Works offline' },
  argTypes: {
    accent: {
      control: 'select',
      options: [undefined, 'violet', 'coral', 'mint', 'sunshine', 'sky'],
    },
  },
  parameters: { controls: { include: ['children', 'accent', 'dot'] } },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {};

export const WithDot: Story = { args: { accent: 'mint', dot: true, children: 'Ready' } };

export const Accents: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      {(['violet', 'coral', 'mint', 'sunshine', 'sky'] as const).map((accent) => (
        <Badge key={accent} {...args} accent={accent} dot>
          {accent}
        </Badge>
      ))}
    </div>
  ),
};
