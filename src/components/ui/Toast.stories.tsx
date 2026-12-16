import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { useToast, type ToastTone } from './toast-context';

function ToastDemo({
  tone,
  title,
  description,
}: {
  tone: ToastTone;
  title: string;
  description?: string;
}) {
  const { toast } = useToast();
  return (
    <Button variant="ghost" onClick={() => toast({ tone, title, description })}>
      Show a {tone} toast
    </Button>
  );
}

/**
 * Short notes that slide in at the bottom and leave on their own. Any
 * component under `<ToastProvider>` can call `useToast().toast(...)`.
 */
const meta = {
  title: 'UI/Toast',
  component: ToastDemo,
  args: { tone: 'success', title: 'Copied', description: 'The colour code is on your clipboard.' },
  argTypes: { tone: { control: 'inline-radio', options: ['success', 'error', 'info'] } },
} satisfies Meta<typeof ToastDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {};

export const Info: Story = {
  args: { tone: 'info', title: 'Ready to work offline', description: undefined },
};

export const Failed: Story = {
  args: {
    tone: 'error',
    title: 'That file is not a PDF',
    description: 'Pick a file ending in .pdf.',
  },
};
