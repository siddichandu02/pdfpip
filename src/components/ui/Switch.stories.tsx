import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Switch } from './Switch';

type SwitchProps = Parameters<typeof Switch>[0];

function Live(props: Omit<SwitchProps, 'on' | 'onChange'> & { startOn?: boolean }) {
  const { startOn = false, ...rest } = props;
  const [on, setOn] = useState(startOn);
  return <Switch {...rest} on={on} onChange={setOn} />;
}

/** An on/off switch with a short hint under it, used for tool options. */
const meta = {
  title: 'UI/Switch',
  component: Live,
  args: {
    label: 'Keep the original date',
    hint: 'The new file gets the date the photo was taken.',
    accent: 'mint',
  },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['label', 'hint', 'accent', 'disabled', 'startOn'] } },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {};

export const On: Story = { args: { startOn: true } };

export const Disabled: Story = { args: { disabled: true } };
