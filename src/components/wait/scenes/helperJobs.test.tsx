import { render } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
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

/** Every wait scene, at a given progress. */
const SCENES = {
  blocks: (p) => <BlocksScene progress={p} />,
  board: (p) => <BoardScene progress={p} />,
  bread: (p) => <BreadScene progress={p} />,
  camera: (p) => <CameraScene progress={p} />,
  cards: (p) => <CardsScene progress={p} />,
  fishing: (p) => <FishingScene progress={p} />,
  flipbook: (p) => <FlipbookScene progress={p} />,
  folder: (p) => <FolderScene progress={p} />,
  frame: (p) => <FrameScene progress={p} />,
  jar: (p) => <JarScene progress={p} />,
  lens: (p) => <LensScene progress={p} />,
  marker: (p) => <MarkerScene progress={p} />,
  paint: (p) => <PaintScene progress={p} />,
  pencil: (p) => <PencilScene progress={p} />,
  pizza: (p) => <PizzaScene progress={p} />,
  print: (p) => <PrintScene progress={p} />,
  quill: (p) => <QuillScene progress={p} />,
  ray: (p) => <RayScene progress={p} />,
  roller: (p) => <RollerScene progress={p} />,
  scrapbook: (p) => <ScrapbookScene progress={p} />,
  shredder: (p) => <ShredderScene progress={p} />,
  stamp: (p) => <StampScene progress={p} />,
  suitcase: (p) => <SuitcaseScene progress={p} />,
  tailor: (p) => <TailorScene progress={p} />,
  wash: (p) => <WashScene progress={p} />,
} satisfies Record<string, (p: number) => ReactElement>;
const NAMES = Object.keys(SCENES) as (keyof typeof SCENES)[];

const helpers = (c: HTMLElement) => [...c.querySelectorAll('[data-helper-anchor]')];
const jobOf = (el: Element) => el.closest('[data-part="helper-job"]');

describe('wait scene helpers', () => {
  it.each(NAMES)('%s: every helper has a job while the work runs', (name) => {
    const { container } = render(SCENES[name](0.3));
    const all = helpers(container);
    expect(all.length).toBeGreaterThan(0);
    for (const helper of all) {
      const job = jobOf(helper);
      expect(job, `${name} has a helper with no job`).not.toBeNull();
      expect(job).toHaveAttribute('data-working', 'true');
    }
  });

  it.each(NAMES)('%s: helpers stop working at the finale', (name) => {
    const { container } = render(SCENES[name](1));
    for (const helper of helpers(container)) {
      expect(jobOf(helper)).not.toHaveAttribute('data-working', 'true');
    }
  });

  it.each(NAMES)('%s: helpers keep still with reduced motion', (name) => {
    const { container } = render(
      <MotionConfig reducedMotion="always">{SCENES[name](0.3)}</MotionConfig>,
    );
    for (const helper of helpers(container)) {
      expect(jobOf(helper)).not.toHaveAttribute('data-working', 'true');
    }
  });
});
