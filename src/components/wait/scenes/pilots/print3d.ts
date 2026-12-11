/*
 * Watermark photos scene in 3D: a little printing press. The press bed leans
 * back toward the viewer and the user's photos lie on it, waiting in a
 * stack at its right end. Pip, in a folded newspaper hat, turns a big
 * flywheel (its other paw points up at each print as it flies), which
 * drives the belt and the inked drum; the drum rolls over
 * each photo as the belt carries it left. The drum's face carries the user's
 * mark in raised type, an ink roller keeps it wet, and the mark appears on
 * each photo exactly where the drum has passed, with a wet shine along the
 * fresh edge and a fine ink mist at the nip. Each finished print pops off
 * the end of the bed and flies up to a drying line, where a peg snaps shut
 * on it and it swings. Finale: the last print flies up, Pip lets go of the
 * wheel, cheers and hops while the line sparkles. The numbers live in
 * printPlan.ts.
 */
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Shape,
  TorusGeometry,
  Vector3,
  type CanvasTexture,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { reach } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BED,
  COUNT,
  DRUM,
  DRUM_3D,
  FLOOR_Y,
  HANG_SCALE,
  LINE,
  PHOTO,
  PRINT_PIP,
  PRINT_SCALE,
  PRINT_TURN,
  TILES,
  WHEEL,
  crankAngle,
  flightAt,
  flyArc,
  hangX,
  photoLeft,
  printFinale,
  printedShare,
  shiftAt,
  swingAt,
} from './printPlan';

const PAPER = '#fffdf7';
/** Pixels per scene unit on the photo canvases. */
const PX = 4;
/** White border round each print, scene units. */
const BORDER = 2;
/** The middle of the bed along x; the bed group sits here. */
const BED_X = (BED.left + BED.right) / 2;
/** Where waiting photos stack at the right end of the bed (their left edge). */
const QUEUE = BED.right - PHOTO.w - 4;
/** How thick a photo is on the stack, so waiting ones pile up. */
const SHEET = 1.4;
const MIST = 14;
const SPARKLES = 16;
/** How far the knob sticks out of the wheel toward the viewer. */
const KNOB = 5;

const hex = (c: Color) => `#${c.getHexString()}`;

/** Loads a picture once; calls back when it is ready. */
function loadImage(url: string | undefined, done: (img: HTMLImageElement) => void) {
  if (!url) return;
  const img = new Image();
  img.onload = () => done(img);
  img.src = url;
}

/** Draws picture `img` cropped to fill the box, or a little landscape when there is none. */
function drawPhoto(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  i: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (img && img.naturalWidth) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k;
    const ih = img.naturalHeight * k;
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  } else {
    // The same little landscapes as the flat scene.
    g.fillStyle = ['#4cc9f0', '#ffc857', '#ff9db1', '#b9a6ff'][i % 4] ?? '#4cc9f0';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#fff8dc';
    g.beginPath();
    g.arc(x + w * 0.74, y + h * 0.3, h * 0.13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3d7d6b';
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x + w * 0.3, y + h * 0.44);
    g.lineTo(x + w * 0.54, y + h * 0.8);
    g.lineTo(x + w * 0.7, y + h * 0.6);
    g.lineTo(x + w, y + h);
    g.fill();
  }
  g.restore();
}

/**
 * Draws the watermark the way the flat scene does: one big mark in the
 * middle, or small ones tiled, turned 20 degrees; the user's picture, or an
 * accent bar when there is none. Units are the photo's own (PHOTO.w wide).
 */
function drawMark(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  picture: HTMLImageElement | null,
  tiled: boolean,
  accent: string,
) {
  const spots: readonly (readonly number[])[] = tiled ? TILES : [[PHOTO.w / 2, PHOTO.h / 2]];
  const w = (tiled ? 17 : 36) * scale;
  for (const [sx = 0, sy = 0] of spots) {
    g.save();
    g.translate(x + sx * scale, y + sy * scale);
    g.rotate((-20 * Math.PI) / 180);
    if (picture && picture.naturalWidth) {
      const k = Math.min(w / picture.naturalWidth, w / 2 / picture.naturalHeight);
      const pw = picture.naturalWidth * k;
      const ph = picture.naturalHeight * k;
      g.drawImage(picture, -pw / 2, -ph / 2, pw, ph);
    } else {
      g.globalAlpha = 0.85;
      g.fillStyle = accent;
      g.beginPath();
      g.roundRect(-w / 2, -2.2 * scale, w, 4.4 * scale, 2.2 * scale);
      g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
  }
}

/** One print: its bare and marked pictures, and a face that shows the marked part where the drum has been. */
function buildPrint(track: Track, i: number) {
  const W = (PHOTO.w + BORDER * 2) * PX;
  const H = (PHOTO.h + BORDER * 2) * PX;
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const bare = sheet();
  const marked = sheet();
  const { tex, g } = canvasTexture(track, W, H, () => {});
  let drawn = '';
  let version = 0;

  const redraw = (
    photo: HTMLImageElement | null,
    picture: HTMLImageElement | null,
    tiled: boolean,
    accent: string,
  ) => {
    const b = bare.getContext('2d');
    const m = marked.getContext('2d');
    if (!b || !m) return;
    b.fillStyle = '#fbf9ff';
    b.fillRect(0, 0, W, H);
    drawPhoto(b, photo, i, BORDER * PX, BORDER * PX, PHOTO.w * PX, PHOTO.h * PX);
    m.clearRect(0, 0, W, H);
    m.drawImage(bare, 0, 0);
    m.save();
    m.beginPath();
    m.rect(BORDER * PX, BORDER * PX, PHOTO.w * PX, PHOTO.h * PX);
    m.clip();
    drawMark(m, BORDER * PX, BORDER * PX, PX, picture, tiled, accent);
    m.restore();
    version++;
  };

  /** `share`: how much is printed, from the left; `wet`: shine along the fresh edge. */
  const show = (share: number, wet: number) => {
    const cut = Math.round((BORDER + PHOTO.w * Math.min(1, Math.max(0, share))) * PX);
    const key = `${share > 0 ? cut : -1}:${wet.toFixed(2)}:${version}`;
    if (!g || key === drawn) return;
    drawn = key;
    g.drawImage(bare, 0, 0);
    if (share > 0) {
      g.drawImage(marked, 0, 0, cut, H, 0, 0, cut, H);
      if (wet > 0) {
        // Wet ink shines just behind the drum.
        const band = Math.min(cut, 12 * PX);
        const grad = g.createLinearGradient(cut - band, 0, cut, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, `rgba(255,255,255,${0.35 * wet})`);
        g.fillStyle = grad;
        g.fillRect(cut - band, 0, band, H);
      }
    }
    (tex as CanvasTexture).needsUpdate = true;
  };

  const group = new Group();
  group.name = `print-${i}`;
  const back = new Mesh(
    track(new BoxGeometry(PHOTO.w + BORDER * 2, PHOTO.h + BORDER * 2, 0.6)),
    track(new MeshStandardMaterial({ color: '#ece6f8', roughness: 0.9 })),
  );
  back.position.z = -0.32;
  const face = new Mesh(
    track(new PlaneGeometry(PHOTO.w + BORDER * 2, PHOTO.h + BORDER * 2)),
    track(new MeshStandardMaterial({ map: tex, roughness: 0.55 })),
  );
  group.add(back, face);
  return { group, redraw, show };
}

/** The drum's face: the user's mark in raised type all the way round. */
function drumTexture(track: Track, accent: string, tiled: boolean) {
  const w = 300;
  const h = 176;
  const made = canvasTexture(track, w, h, () => {});
  const paint = (picture: HTMLImageElement | null) => {
    const g = made.g;
    if (!g) return;
    // Ink-soaked rubber, with the type standing out in fresh ink.
    g.fillStyle = '#2c2547';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 0; x < w; x += 25) g.fillRect(x, 0, 2, h);
    g.fillStyle = accent;
    g.globalAlpha = 0.6;
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, h - 5, w, 5);
    g.globalAlpha = 1;
    // Three marks round the drum, each a photo's worth of type.
    for (let k = 0; k < 3; k++) {
      drawMark(g, k * 100 + 4, 18, (100 - 8) / PHOTO.w, picture, tiled, accent);
    }
    made.tex.needsUpdate = true;
  };
  paint(null);
  return { tex: made.tex, paint };
}

/** A folded newspaper hat on Pip's head: a paper boat with ruled "news" on its sides. */
function buildHat(fox: Fox, track: Track) {
  const news = canvasTexture(track, 96, 48, (g) => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, 96, 48);
    g.fillStyle = 'rgba(59,51,88,0.55)';
    g.fillRect(10, 8, 46, 6);
    g.fillStyle = 'rgba(59,51,88,0.28)';
    for (let l = 0; l < 4; l++) g.fillRect(10, 20 + l * 6, l === 3 ? 30 : 72, 3);
  }).tex;
  const mat = track(new MeshStandardMaterial({ map: news, roughness: 0.85, flatShading: true }));
  const hat = new Group();
  hat.name = 'news-hat';
  // The classic folded boat: a triangle peak over a turned-up band, front and back.
  const shape = new Shape();
  shape.moveTo(-12, 0);
  shape.lineTo(12, 0);
  shape.lineTo(12, 3.4);
  shape.lineTo(0, 15);
  shape.lineTo(-12, 3.4);
  shape.closePath();
  const body = new Mesh(
    track(new ExtrudeGeometry(shape, { depth: 7, bevelEnabled: false })),
    track(new MeshStandardMaterial({ color: PAPER, roughness: 0.85, flatShading: true })),
  );
  body.position.z = -3.5;
  // The folded-up band across the front, with the "news" printed on it.
  const band = new Mesh(track(new PlaneGeometry(24, 6)), mat);
  band.position.set(0, 3, 3.6);
  const flap = new Mesh(
    track(new PlaneGeometry(9, 5)),
    track(new MeshStandardMaterial({ color: '#f1ece0', roughness: 0.9, side: DoubleSide })),
  );
  flap.position.set(0, 8.5, 3.55);
  hat.add(body, band, flap);
  hat.position.set(0, 22, -0.5);
  hat.rotation.z = 0.1;
  fox.head.add(hat);
  return hat;
}

/** A thin rod that can be stretched between two points each frame. */
function rod(radius: number, mat: MeshStandardMaterial, track: Track) {
  const mesh = new Mesh(track(new CylinderGeometry(radius, radius, 1, 6)), mat);
  const dir = new Vector3();
  const up = new Vector3(0, 1, 0);
  return {
    mesh,
    between(a: Vector3, b: Vector3) {
      dir.subVectors(b, a);
      const len = dir.length();
      mesh.position.addVectors(a, b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(up, dir.divideScalar(len || 1));
      mesh.scale.set(1, len, 1);
    },
  };
}

/** A clothes peg on the line: two wooden halves that close on a print. */
function buildPeg(track: Track, wood: MeshStandardMaterial) {
  const peg = new Group();
  const halves = [-1, 1].map((s) => {
    const hinge = new Group();
    const half = new Mesh(track(new BoxGeometry(1.3, 7, 2)), wood);
    half.position.y = -2.5;
    hinge.add(half);
    hinge.position.z = s * 0.8;
    peg.add(hinge);
    return { hinge, s };
  });
  const spring = new Mesh(
    track(new TorusGeometry(1, 0.3, 4, 10)),
    track(new MeshStandardMaterial({ color: '#c9c3dd', roughness: 0.3, metalness: 0.6 })),
  );
  spring.rotation.y = Math.PI / 2;
  spring.position.y = -1.6;
  peg.add(spring);
  return {
    peg,
    /** 0 open, 1 shut on the print. */
    close(k: number) {
      halves.forEach(({ hinge, s }) => {
        hinge.rotation.x = s * (1 - k) * 0.5;
      });
    },
  };
}

/** Builds the Watermark photos scene's 3D cast and returns its per-frame update. */
export function printPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const mat = (color: string | Color, extra: Record<string, unknown> = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra }));
  const accentCss = hex(ctx.accent);
  const tiled = Boolean(ctx.mark?.tiled);
  const wood = mat('#8a6a52');
  const iron = mat('#5b5480', { roughness: 0.5, metalness: 0.35 });
  const brass = mat('#d6a74a', { roughness: 0.35, metalness: 0.6 });

  // The floor rug under the press.
  const rug = new Mesh(track(new BoxGeometry(230, 0.6, 46)), mat('#e9e3f7', { roughness: 0.95 }));
  rug.position.copy(world(170, FLOOR_Y - 0.3, 4));
  ctx.scene.add(rug);

  // The press bed, leaning back toward the viewer, on two iron legs.
  const bed = new Group();
  bed.name = 'press-bed';
  bed.position.copy(world(BED_X, BED.y, 0));
  bed.rotation.x = -BED.tilt;
  ctx.scene.add(bed);
  const plate = new Mesh(track(new BoxGeometry(BED.right - BED.left, BED.depth, 3)), iron);
  plate.position.z = -1.6;
  const felt = new Mesh(
    track(new PlaneGeometry(BED.right - BED.left - 4, BED.depth - 8)),
    mat('#2c2547', { roughness: 0.95, flatShading: false }),
  );
  felt.position.z = 0.02;
  bed.add(plate, felt);
  // Little belt rollers along the near edge, turning with the belt.
  const rollers = Array.from({ length: 9 }, (_, i) => {
    const r = new Mesh(track(new CylinderGeometry(1.6, 1.6, 3, 8)), brass);
    r.rotation.z = Math.PI / 2;
    r.position.set(-(BED.right - BED.left) / 2 + 8 + i * 16.5, -BED.depth / 2 - 0.6, 0);
    bed.add(r);
    return r;
  });
  [BED.left + 12, BED.right - 12].forEach((x) => {
    const len = FLOOR_Y - BED.y + 4;
    const leg = new Mesh(track(new BoxGeometry(4, len, 4)), iron);
    leg.position.copy(world(x, BED.y + len / 2 - 2, -12));
    ctx.scene.add(leg);
    const foot = new Mesh(track(new BoxGeometry(12, 2, 8)), iron);
    foot.position.copy(world(x, FLOOR_Y - 1, -12));
    ctx.scene.add(foot);
  });

  // The drum lies across the bed at DRUM.x on two side arms, with the ink roller riding on top.
  const drumX = DRUM.x - BED_X;
  const R = DRUM_3D.r;
  const drumFace = drumTexture(track, accentCss, tiled);
  const drum = new Mesh(track(new CylinderGeometry(R, R, DRUM_3D.len, 28)), [
    track(new MeshStandardMaterial({ map: drumFace.tex, roughness: 0.45 })),
    brass,
    brass,
  ]);
  drum.name = 'print-drum';
  drum.position.set(drumX, 0, R + 0.4);
  bed.add(drum);
  const inkR = 4.5;
  const inkRoller = new Mesh(
    track(new CylinderGeometry(inkR, inkR, DRUM_3D.len - 4, 16)),
    mat(ctx.accent.clone().multiplyScalar(0.75), { roughness: 0.25, flatShading: false }),
  );
  inkRoller.name = 'ink-roller';
  // Beside the drum, touching it, on the side the photos come from.
  inkRoller.position.set(drumX + R + inkR + 0.2, 0, R + 0.4);
  bed.add(inkRoller);
  // The ink trough behind the roller, brimming with the accent ink.
  const trough = new Mesh(track(new BoxGeometry(10, DRUM_3D.len - 2, 5)), iron);
  trough.position.set(drumX + R + inkR * 2 + 4, 0, R - 1);
  const inkTop = new Mesh(
    track(new PlaneGeometry(8, DRUM_3D.len - 4)),
    mat(ctx.accent, { roughness: 0.15, flatShading: false }),
  );
  inkTop.position.set(drumX + R + inkR * 2 + 4, 0, R + 1.6);
  bed.add(trough, inkTop);
  [-1, 1].forEach((s) => {
    // A cheek at each end of the drum, from the bed up to its axle.
    const arm = new Mesh(track(new BoxGeometry(2 * R + inkR * 2 + 4, 2.4, R + 6)), iron);
    arm.position.set(drumX + inkR + 1, s * (DRUM_3D.len / 2 + 1.6), (R + 6) / 2);
    bed.add(arm);
  });
  // The flywheel Pip turns: a rim, five spokes, a hub and a knob, on a post.
  const wheel = new Group();
  wheel.name = 'flywheel';
  wheel.position.copy(world(WHEEL.x, WHEEL.y, WHEEL.z));
  ctx.scene.add(wheel);
  const spin = new Group();
  wheel.add(spin);
  spin.add(
    new Mesh(
      track(new TorusGeometry(WHEEL.r + 2, 1.7, 8, 28)),
      mat(ctx.accent, { roughness: 0.45, flatShading: false }),
    ),
  );
  for (let k = 0; k < 5; k++) {
    const spoke = new Mesh(track(new BoxGeometry(1.4, WHEEL.r + 2, 1.2)), iron);
    spoke.position.y = (WHEEL.r + 2) / 2;
    const arm = new Group();
    arm.rotation.z = (k / 5) * Math.PI * 2;
    arm.add(spoke);
    spin.add(arm);
  }
  const hub = new Mesh(track(new CylinderGeometry(2.4, 2.4, 3, 10)), brass);
  hub.rotation.x = Math.PI / 2;
  spin.add(hub);
  const handle = new Mesh(track(new CylinderGeometry(0.8, 0.8, KNOB, 8)), iron);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(WHEEL.r, 0, KNOB / 2);
  const knob = new Mesh(track(new CylinderGeometry(1.6, 1.6, 3.6, 10)), wood);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(WHEEL.r, 0, KNOB + 1);
  spin.add(handle, knob);
  const knobNear = new Object3D();
  knobNear.position.set(WHEEL.r, 0, KNOB + 2.4);
  knobNear.name = 'knob-near';
  spin.add(knobNear);
  const post = new Mesh(track(new BoxGeometry(4, FLOOR_Y - WHEEL.y, 4)), iron);
  post.position.copy(world(WHEEL.x, (FLOOR_Y + WHEEL.y) / 2, WHEEL.z - 3));
  ctx.scene.add(post);
  // The drying line on two posts behind Pip, with a peg waiting at each spot.
  const lineMat = mat('#f1ece0', { roughness: 0.9 });
  [LINE.from, LINE.to].forEach((x) => {
    const pole = new Mesh(track(new BoxGeometry(2.4, FLOOR_Y - LINE.y + 4, 2.4)), wood);
    pole.position.copy(world(x, (FLOOR_Y + LINE.y) / 2 - 2, LINE.z));
    ctx.scene.add(pole);
  });
  const cord = rod(0.4, lineMat, track);
  cord.between(world(LINE.from, LINE.y, LINE.z + 1.4), world(LINE.to, LINE.y, LINE.z + 1.4));
  ctx.scene.add(cord.mesh);
  const pegs = Array.from({ length: COUNT }, (_, i) => {
    const p = buildPeg(track, mat('#c99a6b'));
    p.peg.name = `peg-${i}`;
    p.peg.position.copy(world(hangX(i), LINE.y - 2, LINE.z + 1.4));
    p.close(0);
    ctx.scene.add(p.peg);
    return p;
  });

  // The prints.
  const prints = Array.from({ length: COUNT }, (_, i) => {
    const pr = buildPrint(track, i);
    ctx.scene.add(pr.group);
    return { ...pr, level: 0, landedAt: -1 };
  });
  const images = {
    photos: [] as (HTMLImageElement | null)[],
    picture: null as HTMLImageElement | null,
  };
  const redrawAll = () =>
    prints.forEach((pr, i) =>
      pr.redraw(images.photos[i] ?? null, images.picture, tiled, accentCss),
    );
  redrawAll();
  prints.forEach((_, i) => {
    loadImage(ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined, (img) => {
      images.photos[i] = img;
      redrawAll();
    });
  });
  loadImage(ctx.mark?.picture, (img) => {
    images.picture = img;
    drumFace.paint(img);
    redrawAll();
  });

  // Pip, in its newspaper hat.
  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(PRINT_SCALE);
  ctx.scene.add(fox.root);
  buildHat(fox, track);

  // Ink mist at the nip while the drum prints, sparkles along the line in the finale.
  const mist = buildPoints(MIST, 2.2, ctx.accent.clone(), track, false);
  const sparkles = buildPoints(SPARKLES, 5, new Color('#fff4c9'), track, true);
  ctx.scene.add(mist.points, sparkles.points);

  const bedQ = new Quaternion();
  const hangQ = new Quaternion();
  const spinQ = new Quaternion();
  const Z = new Vector3(0, 0, 1);
  const from = new Vector3();
  const to = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const target = new Vector3();
  const restL = new Vector3(-8, 9, 3);
  const restR = new Vector3(9, 10, 6);
  let finaleFor = -1;
  let lastShift = 0;
  let moving = 0;
  let pointing = 0;
  let headX = 0;
  let headY = 0;

  return {
    update(progress, t, dt) {
      const q = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
      const finale = q >= 1;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = printFinale(Math.max(0, finaleFor));
      const shift = shiftAt(q);
      // How fast the belt is going right now (0..1), for the mist and the shine.
      const speed = dt > 0 ? Math.abs(shift - lastShift) / dt : 0;
      moving = follow(moving, Math.min(1, speed / 6), 5, dt);
      if (shift < lastShift - 1) prints.forEach((p) => (p.landedAt = -1));
      lastShift = shift;

      // The belt rollers, the drum, the ink roller and the flywheel all turn with the belt.
      drum.rotation.y = shift / R;
      inkRoller.rotation.y = -(shift / inkR);
      rollers.forEach((r) => (r.rotation.x = -shift / 1.6));
      const turn = crankAngle(shift);
      spin.rotation.z = -turn;
      bed.updateMatrixWorld(true);
      wheel.updateMatrixWorld(true);

      // The prints: on the bed (or waiting on the stack), in flight, or on the line.
      bed.getWorldQuaternion(bedQ);
      let waiting = 0;
      prints.forEach((pr, i) => {
        const fly = flightAt(i, q, beats.last);
        const left = photoLeft(i, shift);
        const queued = left > QUEUE;
        const level = queued ? waiting++ : 0;
        pr.level = follow(pr.level, level, 8, dt);
        const share = printedShare(i, q);
        // Shine while the drum is still on it or just left it.
        const wet = share > 0 && share < 1 ? moving : share >= 1 && fly === 0 ? moving * 0.4 : 0;
        pr.show(share, fly > 0 ? 0 : wet);
        const x = Math.min(left, QUEUE) + PHOTO.w / 2 - BED_X;
        bed.localToWorld(from.set(x, 0, 0.8 + pr.level * SHEET));
        const hung = fly >= 1;
        if (hung && pr.landedAt < 0) pr.landedAt = t;
        if (!hung) pr.landedAt = -1;
        const swing = hung ? swingAt(t - pr.landedAt) : 0;
        const h = (PHOTO.h + BORDER * 2) * HANG_SCALE;
        // Hangs from its peg: the middle sits half a print below the line, swung about the peg.
        to.copy(world(hangX(i), LINE.y + 1, LINE.z));
        to.x += Math.sin(swing) * (h / 2);
        to.y -= Math.cos(swing) * (h / 2);
        hangQ.setFromAxisAngle(Z, swing);
        if (fly <= 0) {
          pr.group.position.copy(from);
          pr.group.quaternion.copy(bedQ);
          pr.group.scale.setScalar(1);
        } else {
          const arc = flyArc(fly);
          pr.group.position.lerpVectors(from, to, arc.k);
          pr.group.position.y += arc.lift;
          pr.group.quaternion.slerpQuaternions(bedQ, hangQ, arc.spin);
          // A little flip on the way, so it reads as tossed rather than slid.
          spinQ.setFromAxisAngle(Z, Math.sin(arc.k * Math.PI) * 0.6);
          pr.group.quaternion.multiply(spinQ);
          pr.group.scale.setScalar(1 + (HANG_SCALE - 1) * arc.k);
        }
        pr.group.visible = left < BED.right + 40 || fly > 0;
        pegs[i]?.close(Math.min(1, Math.max(0, (fly - 0.85) / 0.15)));
        const pg = pegs[i]?.peg;
        if (pg) pg.rotation.z = swing;
      });

      // Pip: a quarter turn toward the wheel, bobbing with each turn; lets go, cheers and hops at the end.
      const bob = Math.sin(turn) * 1.2 * (1 - beats.letGo);
      fox.root.position.copy(world(PRINT_PIP.x, FLOOR_Y - beats.hop * 7, PRINT_PIP.z));
      fox.root.rotation.set(0.03, PRINT_TURN - beats.cheer * 0.45, 0);
      aliveness(fox, t, 0, 0);
      fox.body.rotation.z = -0.06 + Math.cos(turn) * 0.05 * (1 - beats.letGo);
      fox.body.position.y += bob * 0.4;
      fox.root.updateMatrixWorld(true);

      // The back paw on the hip, thrown up to point whenever a print flies to the line.
      const flying = prints.some((_, i) => {
        const f = flightAt(i, q, beats.last);
        return f > 0 && f < 1;
      });
      pointing = follow(pointing, flying && !finale ? 1 : 0, 7, dt);
      target.copy(restL).lerp(b.set(-11, 27, 3), pointing);
      if (beats.cheer > 0) target.lerp(b.set(-16, 30, 0), beats.cheer);
      reach(fox, 'L', target);
      // The front paw on the knob, going round with it.
      knobNear.getWorldPosition(a);
      fox.body.worldToLocal(target.copy(a));
      target.lerp(restR, beats.letGo);
      if (beats.cheer > 0) target.lerp(b.set(16, 30, 0), beats.cheer);
      reach(fox, 'R', target);

      // Pip watches the drum, then looks up at each print as it flies to the line.
      headY = follow(headY, finale && beats.cheer > 0 ? -0.3 : flying ? -0.2 : 0.1, 6, dt);
      headX = follow(headX, flying || beats.cheer > 0 ? -0.3 : 0.12, 6, dt);
      fox.head.rotation.set(headX, headY, 0);
      const perk = flying ? 0.2 : finale ? 0.15 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Ink mist where the drum meets the photos, only while the belt runs.
      mist.points.visible = moving > 0.05 && !finale;
      if (mist.points.visible) {
        for (let i = 0; i < MIST; i++) {
          const k = (t * 1.3 + hash(i + 3)) % 1;
          bed.localToWorld(
            a.set(drumX + 2 + k * 10, (hash(i + 9) - 0.5) * DRUM_3D.len * 0.8, 1 + k * 5),
          );
          mist.set(i, a.x, a.y, a.z);
        }
        mist.mat.opacity = 0.55 * moving;
        mist.done();
      }

      // Finale sparkles drifting up along the line.
      sparkles.points.visible = finale && beats.cheer > 0;
      if (sparkles.points.visible) {
        for (let i = 0; i < SPARKLES; i++) {
          const k = (finaleFor * 0.7 + hash(i + 40)) % 1;
          sparkles.set(
            i,
            LINE.from + 10 + hash(i + 50) * (LINE.to - LINE.from - 20),
            -(LINE.y + 30) + k * 26,
            LINE.z + 6 + hash(i + 60) * 10,
          );
        }
        sparkles.mat.opacity = beats.cheer * 0.9;
        sparkles.done();
      }
    },
  };
}
