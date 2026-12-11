/*
 * The 3D layer drawn over a wait scene: a transparent three.js canvas whose
 * camera maps 1:1 onto the scene's viewBox. PILOTS maps each scene kind to
 * its pilot; to add a 3D scene, write `<x>Plan.ts` and `<x>3d.ts`, add the
 * kind here and render <Pip3DSlot kind=...> from the flat scene.
 */
import { useEffect, useRef } from 'react';
import { cssColor, createSceneStage } from '../../../pip3d/sceneStage';
import type { NumberPosition } from '../../../../lib/pdf/number-format';
import type { Accent } from '../../../ui/accent';
import type { BlockCode, PaintMark, Pilot, PilotContext } from './pilot';
import { blocksPilot } from './blocks3d';
import { boardPilot } from './board3d';
import { breadPilot } from './bread3d';
import { cameraPilot } from './camera3d';
import { cardsPilot } from './cards3d';
import { fishingPilot } from './fishing3d';
import { flipPilot } from './flip3d';
import { folderPilot } from './folder3d';
import { framePilot } from './frame3d';
import { lensPilot } from './lens3d';
import { mergePilot } from './merge3d';
import { paintPilot } from './paint3d';
import { rayPilot } from './ray3d';
import { pencilPilot } from './pencil3d';
import { pizzaPilot } from './pizza3d';
import { printPilot } from './print3d';
import { redactPilot } from './redact3d';
import { rollerPilot } from './roller3d';
import { scrapbookPilot } from './scrapbook3d';
import { shredderPilot } from './shredder3d';
import { signPilot } from './sign3d';
import { stampPilot } from './stamp3d';
import { suitcasePilot } from './suitcase3d';
import { tailorPilot } from './tailor3d';
import { washPilot } from './wash3d';

export type PilotKind =
  | 'redact'
  | 'merge'
  | 'split'
  | 'rotate'
  | 'sign'
  | 'compress'
  | 'images'
  | 'convert'
  | 'resize'
  | 'exif'
  | 'organize'
  | 'numbers'
  | 'watermark'
  | 'pdf-images'
  | 'extract'
  | 'details'
  | 'forms'
  | 'ocr'
  | 'qr'
  | 'collage'
  | 'shot'
  | 'palette'
  | 'favicon'
  | 'gif'
  | 'photo-mark';

const PILOTS: Record<PilotKind, (ctx: PilotContext) => Pilot> = {
  redact: redactPilot,
  merge: mergePilot,
  split: breadPilot,
  rotate: pizzaPilot,
  sign: signPilot,
  compress: suitcasePilot,
  images: scrapbookPilot,
  convert: washPilot,
  resize: tailorPilot,
  exif: shredderPilot,
  organize: cardsPilot,
  numbers: stampPilot,
  watermark: rollerPilot,
  'pdf-images': cameraPilot,
  extract: fishingPilot,
  details: folderPilot,
  forms: pencilPilot,
  ocr: lensPilot,
  qr: blocksPilot,
  collage: boardPilot,
  shot: framePilot,
  palette: paintPilot,
  favicon: rayPilot,
  gif: flipPilot,
  'photo-mark': printPilot,
};

const FALLBACK: Record<Accent, string> = {
  coral: '#ff6b8b',
  violet: '#7c5cff',
  mint: '#3ddc97',
  sunshine: '#ffc857',
  sky: '#4cc9f0',
};

export interface Pip3DLayerProps {
  kind: PilotKind;
  /** The scene's viewBox size; the canvas maps 1:1 onto it. */
  width: number;
  height: number;
  progress: number;
  /** Pip's colour and the tool's accent. */
  pip: Accent;
  accent: Accent;
  thumbs?: readonly string[];
  /** Piece count for scenes that have one (Split's slices, Rotate's pages, Organize's cards, the GIF's frames). */
  slices?: number;
  /** A short label for scenes that show one (Convert's new format). */
  label?: string;
  /** The output's shape, width / height, for scenes that show it (Resize's pattern). */
  aspect?: number;
  /** What each page's stamp says (Page numbers); null leaves a page bare. */
  labels?: readonly (string | null)[];
  /** Where the number goes on the page (Page numbers). */
  position?: NumberPosition;
  /** The watermark the roller paints on (Watermark). */
  mark?: PaintMark;
  /** Everything was removed: a tick instead of words (Edit details). */
  wiped?: boolean;
  /** The answers are being locked in: the field boxes melt away (Fill form). */
  flatten?: boolean;
  /** The code the blocks carry (QR). */
  code?: BlockCode;
  /** The palette being saved (Color palette). */
  colors?: readonly string[];
  onReady?: () => void;
  onFail?: () => void;
}

/** The canvas reaches this far past each edge of the scene, so ears and hops near the edge are not cut off. */
const PAD = 0.15;

/**
 * A 3D Pip acting out a wait scene, drawn over the flat scene on a
 * transparent canvas. Lives in its own chunk with three.js and only loads
 * when the scene starts. The scene's progress is read every frame, so the 3D
 * moves stay in step with the real work.
 */
export default function Pip3DLayer(props: Pip3DLayerProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { kind, width, height, pip, accent, slices, label, aspect, position, wiped, flatten } =
    props;
  // Labels arrive as a fresh array on every render; rebuild only when the text changes.
  const labelKey = props.labels ? JSON.stringify(props.labels) : '';
  const markKey = props.mark ? JSON.stringify(props.mark) : '';
  const codeKey = props.code ? JSON.stringify(props.code) : '';
  const colorsKey = props.colors ? JSON.stringify(props.colors) : '';

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stage: ReturnType<typeof createSceneStage>;
    try {
      stage = createSceneStage(el, width, height, PAD, () => latest.current.onFail?.());
    } catch {
      latest.current.onFail?.();
      return;
    }
    const pilot = PILOTS[kind]({
      scene: stage.scene,
      track: stage.track,
      pip: cssColor(pip, FALLBACK[pip]),
      accent: cssColor(accent, FALLBACK[accent]),
      thumbs: latest.current.thumbs ?? [],
      slices,
      label,
      aspect,
      labels: labelKey ? (JSON.parse(labelKey) as (string | null)[]) : undefined,
      position,
      mark: markKey ? (JSON.parse(markKey) as PaintMark) : undefined,
      wiped,
      flatten,
      code: codeKey ? (JSON.parse(codeKey) as BlockCode) : undefined,
      colors: colorsKey ? (JSON.parse(colorsKey) as string[]) : undefined,
    });
    stage.start(
      (t, dt) => pilot.update(latest.current.progress, t, dt),
      () => latest.current.onReady?.(),
    );
    return () => stage.dispose();
  }, [
    kind,
    width,
    height,
    pip,
    accent,
    slices,
    label,
    aspect,
    labelKey,
    position,
    markKey,
    wiped,
    flatten,
    codeKey,
    colorsKey,
  ]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      data-testid="pip-3d"
      data-kind={kind}
      className="pointer-events-none absolute"
      style={{ inset: `-${PAD * 100}%` }}
    />
  );
}
