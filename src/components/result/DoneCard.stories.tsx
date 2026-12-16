import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../ui';
import { DoneCard } from './DoneCard';
import { ZipContents } from './ZipContents';

const PDF = new Blob(['%PDF-1.7'], { type: 'application/pdf' });

/**
 * The finish line of every tool: confetti, a sealed envelope that turns over,
 * then the file name, a plain summary and the download button. Focus moves to
 * the heading when it appears so screen readers hear the result.
 */
const meta = {
  title: 'Result/DoneCard',
  component: DoneCard,
  args: {
    accent: 'violet',
    title: 'Your PDF is ready',
    fileName: 'Quarterly-report-merged.pdf',
    blob: PDF,
    details: '3 files joined, 24 pages, 1.2 MB.',
    downloadLabel: 'Download PDF',
    actions: [
      { label: 'Merge other PDFs', onClick: () => {} },
      { label: 'Change the order', onClick: () => {} },
    ],
  },
  argTypes: {
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: {
    controls: { include: ['accent', 'title', 'fileName', 'details', 'downloadLabel'] },
  },
  decorators: [(Story) => <div className="mx-auto max-w-xl">{Story()}</div>],
} satisfies Meta<typeof DoneCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Merged: Story = {};

/** Press the button to watch the envelope flip again. */
export const Replay: Story = {
  render: function Render(args) {
    const [run, setRun] = useState(0);
    return (
      <div className="grid gap-4">
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() => setRun((n) => n + 1)}
        >
          Play again
        </Button>
        <DoneCard key={run} {...args} />
      </div>
    );
  },
};

/** Results that come as a ZIP list every file inside with its own save button. */
export const ZipResult: Story = {
  args: {
    accent: 'coral',
    title: 'Your files are ready',
    fileName: 'report-split.zip',
    details: '3 PDFs, 812 KB in all.',
    downloadLabel: 'Download ZIP',
    actions: [{ label: 'Split another PDF', onClick: () => {} }],
    extra: (
      <ZipContents
        blob={new Blob([], { type: 'application/zip' })}
        accent="coral"
        items={[
          { name: 'report-part-1.pdf', detail: 'pages 1-3' },
          { name: 'report-part-2.pdf', detail: 'pages 4-6' },
          { name: 'report-part-3.pdf', detail: 'pages 7-9' },
        ]}
      />
    ),
  },
};
