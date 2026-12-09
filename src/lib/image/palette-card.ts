// The saved palette card: the photo on top and one paint chip per colour
// below it, with the hex code under each. Layout is plain numbers so it can
// be tested; painting runs in the Colour palette worker.

import { inkOn, uniqueNames, type Swatch } from './palette';

/** Width of the saved palette card, in pixels. */
export const CARD_WIDTH = 1600;
const PAD = 48;
const GAP = 16;
const CHIP_COLOR = 300;
const CHIP_LABEL = 112;

/** Where everything goes on the saved palette card, in pixels: the photo and one chip per colour. */
export interface CardLayout {
  width: number;
  height: number;
  photo: { x: number; y: number; w: number; h: number } | null;
  chips: { x: number; y: number; w: number; color: number; label: number }[];
}

/**
 * A card with the photo on top and one paint chip per colour below it. Up to
 * six chips sit in one row; more wrap to a second row.
 */
export function cardLayout(count: number, photoAspect: number | null): CardLayout {
  const inner = CARD_WIDTH - PAD * 2;
  const photo =
    photoAspect && photoAspect > 0
      ? {
          x: PAD,
          y: PAD,
          w: inner,
          // Keep very tall photos from swallowing the card.
          h: Math.round(inner / Math.max(photoAspect, 1.25)),
        }
      : null;
  const perRow = count > 6 ? Math.ceil(count / 2) : Math.max(1, count);
  const w = (inner - GAP * (perRow - 1)) / perRow;
  const top = photo ? photo.y + photo.h + GAP * 2 : PAD;
  const chips = Array.from({ length: count }, (_, i) => ({
    x: Math.round(PAD + (i % perRow) * (w + GAP)),
    y: top + Math.floor(i / perRow) * (CHIP_COLOR + CHIP_LABEL + GAP),
    w: Math.round(w),
    color: CHIP_COLOR,
    label: CHIP_LABEL,
  }));
  const rows = Math.ceil(count / perRow);
  const height = top + rows * (CHIP_COLOR + CHIP_LABEL) + (rows - 1) * GAP + PAD;
  return { width: CARD_WIDTH, height, photo, chips };
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Picture = CanvasImageSource & { width: number; height: number };

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Paint the card. Used for the saved PNG, so text uses fonts every system has. */
export function paintCard(
  ctx: Ctx,
  layout: CardLayout,
  swatches: readonly Swatch[],
  photo: Picture | null,
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, layout.width, layout.height);
  const box = layout.photo;
  if (box && photo) {
    // Cover the box, cropped around the middle.
    const k = Math.max(box.w / photo.width, box.h / photo.height);
    const sw = box.w / k;
    const sh = box.h / k;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, 20);
    ctx.clip();
    ctx.drawImage(
      photo,
      (photo.width - sw) / 2,
      (photo.height - sh) / 2,
      sw,
      sh,
      box.x,
      box.y,
      box.w,
      box.h,
    );
    ctx.restore();
  }
  const names = uniqueNames(swatches);
  swatches.forEach((s, i) => {
    const chip = layout.chips[i];
    if (!chip) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(chip.x, chip.y, chip.w, chip.color + chip.label, 16);
    ctx.clip();
    ctx.fillStyle = '#f4f2fa';
    ctx.fillRect(chip.x, chip.y, chip.w, chip.color + chip.label);
    ctx.fillStyle = s.hex;
    ctx.fillRect(chip.x, chip.y, chip.w, chip.color);
    ctx.restore();

    const left = chip.x + 20;
    const room = chip.w - 40;
    ctx.textBaseline = 'alphabetic';
    if (s.share > 0) {
      ctx.fillStyle = inkOn(s.rgb);
      ctx.globalAlpha = 0.8;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(
        `${Math.max(1, Math.round(s.share * 100))}%`,
        left,
        chip.y + chip.color - 22,
        room,
      );
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#0b0b1a';
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(s.hex.toUpperCase(), left, chip.y + chip.color + 50, room);
    ctx.fillStyle = '#5b5878';
    ctx.font = `500 26px ${FONT}`;
    ctx.fillText(names[i] ?? '', left, chip.y + chip.color + 88, room);
  });
}
