import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';

const arrow = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * The one button used everywhere. It squashes on press and lifts a little on
 * hover (both off with reduced motion). `accent` only matters for the accent
 * variant, where it takes the tool's colour.
 */
const meta = {
  title: 'UI/Button',
  component: Button,
  args: { children: 'Merge PDFs', variant: 'primary', size: 'md' },
  parameters: { controls: { include: ['children', 'variant', 'size', 'accent', 'disabled'] } },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'accent', 'ghost'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Ghost: Story = { args: { variant: 'ghost', children: 'Choose files' } };

export const WithIcon: Story = { args: { icon: arrow, children: 'Continue' } };

export const Disabled: Story = { args: { disabled: true } };

/** Every tool colour on the accent variant. */
export const Accents: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-3">
      {(['violet', 'coral', 'mint', 'sunshine', 'sky'] as const).map((accent) => (
        <Button key={accent} {...args} variant="accent" accent={accent}>
          {accent}
        </Button>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args} size="md">
        Medium
      </Button>
      <Button {...args} size="lg">
        Large
      </Button>
    </div>
  ),
};
