import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pettable } from './Pettable';
import { Pip, type PipPose } from './Pip';
import type { PipAccessory } from './accessories';

const POSES: PipPose[] = ['sit', 'wave', 'puzzled', 'hold', 'celebrate', 'shrug'];
const ACCESSORIES: PipAccessory[] = [
  'chef-hat',
  'knife',
  'dough',
  'camera',
  'quill',
  'suitcase',
  'magnifier',
  'bubbles',
  'scissors',
  'cards',
  'stamp',
  'roller',
  'instant',
  'rod',
  'tag',
  'pencil',
  'marker',
  'reading-glass',
  'block',
  'inked-roller',
  'pushpin',
  'picture-frame',
  'paint-bucket',
  'shrink-ray',
  'flipbook',
  'sunglasses',
];

/**
 * Pip, the folded-paper fox who acts out every job. This is the flat SVG Pip
 * used on cards, the result screens and whenever 3D is off. It blinks and
 * twitches an ear on its own; `watch` makes its eyes follow the pointer.
 * Without a `title` it is decorative and hidden from screen readers.
 */
const meta = {
  title: 'Pip/Pip',
  component: Pip,
  args: { pose: 'sit', accent: 'coral', className: 'h-56' },
  argTypes: {
    pose: { control: 'select', options: POSES },
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
    accessory: { control: 'select', options: [null, ...ACCESSORIES] },
  },
  parameters: {
    controls: { include: ['pose', 'accent', 'accessory', 'watch', 'asleep', 'title'] },
  },
} satisfies Meta<typeof Pip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Sitting: Story = {};

/** Eyes follow the pointer around the page. */
export const Watching: Story = { args: { watch: true } };

export const Asleep: Story = { args: { asleep: true } };

export const Poses: Story = {
  render: (args) => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {POSES.map((pose) => (
        <figure key={pose} className="rounded-panel border border-line bg-surface p-4">
          <Pip {...args} pose={pose} className="mx-auto h-36" />
          <figcaption className="mt-2 text-center text-sm font-semibold capitalize">
            {pose}
          </figcaption>
        </figure>
      ))}
    </div>
  ),
};

/** Pip comes in every tool colour; coral is its own. */
export const Accents: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-end gap-6">
      {(['coral', 'violet', 'mint', 'sunshine', 'sky'] as const).map((accent) => (
        <Pip key={accent} {...args} accent={accent} className="h-28" />
      ))}
    </div>
  ),
};

/** What Pip wears or holds when someone hovers a tool card on the home page. */
export const Accessories: Story = {
  render: (args) => (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
      {ACCESSORIES.map((accessory) => (
        <figure key={accessory} className="rounded-2xl border border-line bg-surface p-3">
          <Pip {...args} accessory={accessory} className="mx-auto h-24" />
          <figcaption className="mt-1 text-center text-xs text-muted">{accessory}</figcaption>
        </figure>
      ))}
    </div>
  ),
};

/** Tap Pip for a heart; a few quick taps in a row and it does a flip. */
export const Petting: Story = {
  render: (args) => (
    <Pettable className="h-56 w-48">
      {({ flipping }) => (
        <Pip {...args} pose={flipping ? 'celebrate' : args.pose} className="h-full" />
      )}
    </Pettable>
  ),
};
