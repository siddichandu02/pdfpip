import type { Meta, StoryObj } from '@storybook/react-vite';
import { ErrorCard } from './ErrorCard';

/**
 * When a job fails Pip shrugs and scratches its head, and the card says what
 * went wrong in plain words. If one file is to blame, going back leads; after a
 * new version went live, reloading is the fix.
 */
const meta = {
  title: 'Result/ErrorCard',
  component: ErrorCard,
  args: {
    title: 'The merge did not finish',
    message: 'Something went wrong while merging. Your files are fine; try again.',
    onRetry: () => {},
    onBack: () => {},
  },
  parameters: {
    controls: { include: ['title', 'message', 'fileName', 'retryLabel', 'backLabel'] },
  },
  decorators: [(Story) => <div className="mx-auto max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ErrorCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TryAgain: Story = {};

export const OneFileToBlame: Story = {
  args: {
    message: 'scan-02.pdf could not be read. It may be damaged or password protected.',
    fileName: 'scan-02.pdf',
  },
};

export const NewVersionOut: Story = {
  args: { reason: 'updated', onReload: () => {} },
};
