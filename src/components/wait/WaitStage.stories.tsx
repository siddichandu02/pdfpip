import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_STEPS } from './progress';
import { WaitStage } from './WaitStage';

/**
 * The wait screen every tool shares: a story scene, the step list and one
 * progress bar tied to real work (reading, working, packing), never a timer.
 * Without a scene Pip sits and watches. See "Wait scenes" for each tool's story.
 */
const meta = {
  title: 'Wait/WaitStage',
  component: WaitStage,
  args: { title: 'Merging 3 PDFs', current: 'working', progress: 0.4, accent: 'violet' },
  argTypes: {
    current: { control: 'inline-radio', options: DEFAULT_STEPS.map((s) => s.id) },
    progress: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['title', 'current', 'progress', 'accent', 'canSkip'] } },
} satisfies Meta<typeof WaitStage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PipWatching: Story = {};

export const Reading: Story = { args: { current: 'reading', progress: 0.2 } };

export const Packing: Story = { args: { current: 'packing', progress: 0.8 } };

/** The quiet Skip link shows once the result is ready before the story ends. */
export const WithSkip: Story = { args: { onSkip: () => {}, canSkip: true } };

/** A tool with its own steps brings its own words. */
export const OwnSteps: Story = {
  args: {
    title: 'Reading note.jpg',
    accent: 'coral',
    steps: [
      { id: 'language', label: 'Getting the language ready' },
      { id: 'reading', label: 'Reading the words' },
      { id: 'tidy', label: 'Tidying up the text' },
    ],
    current: 'reading',
    progress: 0.5,
  },
};
