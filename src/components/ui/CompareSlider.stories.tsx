import type { Meta, StoryObj } from '@storybook/react-vite';
import { samplePhoto } from '../../stories/samples';
import { CompareSlider } from './CompareSlider';

/**
 * Before and after, split by a line you drag (or move with the arrow keys).
 * Used by Compress image to show what each setting does to the picture.
 */
const meta = {
  title: 'UI/CompareSlider',
  component: CompareSlider,
  args: {
    before: samplePhoto('#4cc9f0'),
    after: samplePhoto('#2f8fb0'),
    beforeAlt: 'A sunny hillside',
    beforeLabel: 'Before, 2.4 MB',
    afterLabel: 'After, 380 KB',
    accent: 'coral',
    aspect: 4 / 3,
  },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
    fit: { control: 'inline-radio', options: ['cover', 'contain'] },
  },
  parameters: { controls: { include: ['beforeLabel', 'afterLabel', 'accent', 'fit', 'aspect'] } },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof CompareSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const StillDrawing: Story = {
  args: { after: null },
};
