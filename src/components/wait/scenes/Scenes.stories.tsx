import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import type { Accent } from '../../ui';
import { ScenePlayer } from '../../../stories/ScenePlayer';
import { SAMPLE_PAGES as PAGES, SAMPLE_PHOTOS as PHOTOS } from '../../../stories/samples';
import { BlocksScene } from './BlocksScene';
import { BoardScene } from './BoardScene';
import { BreadScene } from './BreadScene';
import { CameraScene } from './CameraScene';
import { CardsScene } from './CardsScene';
import { FishingScene } from './FishingScene';
import { FlipbookScene } from './FlipbookScene';
import { FolderScene } from './FolderScene';
import { FrameScene } from './FrameScene';
import { JarScene } from './JarScene';
import { LensScene } from './LensScene';
import { MarkerScene } from './MarkerScene';
import { PaintScene } from './PaintScene';
import { PencilScene } from './PencilScene';
import { PizzaScene } from './PizzaScene';
import { PrintScene } from './PrintScene';
import { QuillScene } from './QuillScene';
import { RayScene } from './RayScene';
import { RollerScene } from './RollerScene';
import { ScrapbookScene } from './ScrapbookScene';
import { ShredderScene } from './ShredderScene';
import { StampScene } from './StampScene';
import { SuitcaseScene } from './SuitcaseScene';
import { TailorScene } from './TailorScene';
import { WashScene } from './WashScene';

/**
 * Every tool's wait scene inside the real wait screen. Each plays its whole
 * story (about 8 s) on a loop; switch `play` off and drag `progress` to hold
 * any moment. Pip and the helpers are drawn in 3D when WebGL is there, flat
 * otherwise. Scenes have no docs page of their own: two dozen 3D canvases on
 * one page would be too much for a browser.
 */
const meta = {
  title: 'Wait scenes',
  component: ScenePlayer,
  tags: ['!autodocs'],
  args: { play: true, progress: 0.5 },
  argTypes: {
    progress: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
    accent: { control: 'select', options: ['violet', 'coral', 'mint', 'sunshine', 'sky'] },
  },
  parameters: { controls: { include: ['play', 'progress', 'accent', 'title'] } },
  decorators: [(Story) => <div className="py-4">{Story()}</div>],
} satisfies Meta<typeof ScenePlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A story for one scene: its wait-screen title, accent and how to draw it at a given progress. */
const scene = (
  title: string,
  accent: Accent,
  draw: (progress: number, accent: Accent) => ReactNode,
): Story => ({
  args: { title, accent, scene: () => null },
  render: (args) => <ScenePlayer {...args} scene={(p) => draw(p, args.accent)} />,
});

export const Merge = scene('Merging 3 PDFs', 'violet', (p, a) => (
  <JarScene progress={p} accent={a} thumbs={PAGES} />
));

export const Split = scene('Splitting report.pdf', 'coral', (p, a) => (
  <BreadScene progress={p} accent={a} thumb={PAGES[1]} />
));

export const Compress = scene('Shrinking brochure.pdf', 'coral', (p, a) => (
  <SuitcaseScene progress={p} accent={a} thumb={PAGES[3]} />
));

export const Rotate = scene('Turning scan.pdf', 'sunshine', (p, a) => (
  <PizzaScene progress={p} accent={a} thumb={PAGES[2]} />
));

export const Organize = scene('Organizing report.pdf', 'sky', (p, a) => (
  <CardsScene progress={p} accent={a} thumbs={PAGES} />
));

export const PageNumbers = scene('Numbering report.pdf', 'coral', (p, a) => (
  <StampScene
    progress={p}
    accent={a}
    thumb={PAGES[1]}
    labels={[null, 'Page 1', 'Page 2', 'Page 3', 'Page 4']}
  />
));

export const Watermark = scene('Watermarking report.pdf', 'violet', (p, a) => (
  <RollerScene
    progress={p}
    accent={a}
    thumb={PAGES[0]}
    mark={{ text: 'CONFIDENTIAL', color: 'rgb(214 41 56)', angle: 45 }}
  />
));

export const Sign = scene('Signing lease.pdf', 'sky', (p, a) => (
  <QuillScene progress={p} accent={a} thumb={PAGES[0]} />
));

export const Redact = scene('Blacking out statement.pdf', 'violet', (p, a) => (
  <MarkerScene progress={p} accent={a} thumb={PAGES[0]} />
));

export const FillForms = scene('Filling in lease.pdf', 'coral', (p, a) => (
  <PencilScene progress={p} accent={a} thumb={PAGES[0]} flatten />
));

export const Metadata = scene('Relabelling report.pdf', 'sunshine', (p, a) => (
  <FolderScene progress={p} accent={a} thumb={PAGES[0]} title="Q3 report" />
));

export const PdfToImages = scene('Turning report.pdf into pictures', 'sky', (p, a) => (
  <CameraScene progress={p} accent={a} thumb={PAGES[0]} pages={[1, 2, 3, 4, 5, 6]} />
));

export const ExtractImages = scene('Fishing 5 pictures out of report.pdf', 'mint', (p, a) => (
  <FishingScene progress={p} accent={a} thumb={PAGES[0]} pictures={PHOTOS} count={5} />
));

export const ImagesToPdf = scene('Making a PDF of 4 photos', 'mint', (p, a) => (
  <ScrapbookScene progress={p} accent={a} photos={PHOTOS} />
));

export const Convert = scene('Converting 2 photos to JPG', 'sky', (p, a) => (
  <WashScene progress={p} accent={a} thumb={PHOTOS[0]} label="JPG" />
));

export const ResizeCrop = scene('Cutting beach.jpg to 1080 × 1350', 'sunshine', (p, a) => (
  <TailorScene progress={p} accent={a} thumb={PHOTOS[1]} aspect={4 / 5} label="1080 × 1350" />
));

export const RemoveExif = scene('Removing details from 3 photos', 'violet', (p, a) => (
  <ShredderScene progress={p} accent={a} thumb={PHOTOS[0]} />
));

export const ImageWatermark = scene('Watermarking 4 photos', 'sunshine', (p, a) => (
  <PrintScene progress={p} accent={a} photos={PHOTOS} />
));

export const ImageToText = scene('Reading note.jpg', 'coral', (p, a) => (
  <LensScene progress={p} accent={a} thumb={PHOTOS[0]} />
));

export const Collage = scene('Making a collage of 6 photos', 'sky', (p, a) => (
  <BoardScene progress={p} accent={a} photos={PHOTOS} />
));

export const ScreenshotFrame = scene('Framing screenshot.png', 'violet', (p, a) => (
  <FrameScene progress={p} accent={a} photo={PHOTOS[0]} />
));

export const Palette = scene('Mixing the colours of sunset.jpg', 'sunshine', (p, a) => (
  <PaintScene progress={p} accent={a} photo={PHOTOS[0]} />
));

export const Favicon = scene('Making icons from logo.png', 'sky', (p, a) => (
  <RayScene progress={p} accent={a} photo={PHOTOS[0]} />
));

export const Gif = scene('Making a GIF of 4 photos', 'sunshine', (p, a) => (
  <FlipbookScene progress={p} accent={a} photos={PHOTOS} pages={4} />
));

export const QrCode = scene('Building your QR code', 'mint', (p, a) => (
  <BlocksScene progress={p} accent={a} />
));
