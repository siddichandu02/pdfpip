import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Tooltip } from './Tooltip';

/**
 * A short label that appears on hover or keyboard focus after a small delay.
 * Wraps a single focusable element and names it for screen readers.
 */
const meta = {
  title: 'UI/Tooltip',
  component: Tooltip,
  args: {
    content: 'Turn every page a quarter to the right',
    side: 'top',
    delay: 250,
    children: <Button variant="ghost">Rotate</Button>,
  },
  argTypes: { side: { control: 'inline-radio', options: ['top', 'bottom'] } },
  parameters: { controls: { include: ['content', 'side', 'delay'] } },
  decorators: [(Story) => <div className="flex justify-center pt-16 pb-16">{Story()}</div>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Top: Story = {};

export const Bottom: Story = { args: { side: 'bottom' } };
