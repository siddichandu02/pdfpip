/*
 * Page numbers scene in 3D. Pip stands at a stamping desk with a big
 * numbering stamp in its right paw: a wooden knob and handle, a block with a
 * little number plate on its front that flips to the next number, and a
 * rubber face that glistens with fresh ink. The user's pages wait in a stack
 * on a board leaning back on the desk. For each page Pip dabs the stamp on
 * the ink pad (the felt gives under it and ink spits up), swings it over,
 * lines up the corner the user picked and thumps it down: the number appears
 * wet and shiny where the rubber hit, a ring of ink and a few specks fly out,
 * the stamps on the rack at the back rattle, and Pip's other paw holds the
 * page's corner still. The stamped page then flies over to a wire tray.
 * A page the user left without a number gets a hover and a head shake
 * instead. A desk lamp lights the board with dust drifting in its glow.
 * Finale: the last page lands, the stamp goes back to stand on its pad, the
 * pile in the tray squares up and sparkles, and Pip cheers with a hop.
 * The numbers live in stampPlan.ts.
 */
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PointLight,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
  type CanvasTexture,
} from 'three';
import type { NumberPosition } from '../../../../lib/pdf/number-format';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BOARD,
  DESK_TOP,
  PAD_3D,
  PAGE_3D,
  STAMP_FLOOR,
  STAMP_HOME,
  STAMP_SCALE as S,
  STAMP_TURN,
  STAMP_Z,
  TRAY,
  flightAt,
  markSpot,
  onBoard,
  onTray,
  padPoint,
  pageAt,
  pageCount,
  stackOff,
  stampFinale,
  stampPlan,
  trayOff,
} from './stampPlan';

/** Canvas pixels per scene unit on a page's face. */
const PX = 6;
/** The stamp is drawn this much bigger than its model, so its number plate reads. */
const STAMP_SIZE = 1.35;
/** How long a fresh number shines wet, in seconds. */
const WET_FOR = 0.7;
const SPECKS = 14;
const MOTES = 14;
const SPARKS = 16;
const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const UP = new Vector3(0, 1, 0);
/** Where the left paw holds the tally counter, by the chest (body space). */
const REST_L = new Vector3(-6, 16, 9);
/** The lamp at the back of the desk, and where its bulb is. */
const LAMP = { x: 244, z: -24 };
const BULB = { x: 222, y: 92, z: -8 };

const hex = (c: Color) => `#${c.getHexString()}`;

/** A wooden desk running off the right edge, with a drawer and a pull. */
function buildDesk(track: Track) {
  const desk = new Group();
  const wood = track(
    new MeshStandardMaterial({ color: '#6f5a8a', roughness: 0.8, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#4b3d63', roughness: 0.9, flatShading: true }),
  );
  const top = new Mesh(track(new BoxGeometry(184, 5, 60)), wood);
  top.position.set(126 + 92, -(DESK_TOP + 2.5), -14);
  const front = new Mesh(track(new BoxGeometry(180, 30, 54)), dark);
  front.position.set(128 + 90, -(DESK_TOP + 20), -16);
  const panel = new Mesh(track(new BoxGeometry(60, 15, 1.2)), wood);
  panel.position.set(214, -(DESK_TOP + 15), 11);
  const pull = new Mesh(track(new BoxGeometry(10, 1.8, 1.6)), dark);
  pull.position.set(214, -(DESK_TOP + 15), 12.2);
  const trim = new Mesh(track(new BoxGeometry(184, 1.6, 2)), dark);
  trim.position.set(126 + 92, -(DESK_TOP + 5.6), 15.5);
  desk.add(top, front, panel, pull, trim);
  return desk;
}

/** The ink pad: a tin with the inked felt in it and its lid standing open behind. */
function buildPad(ctx: PilotContext) {
  const { track } = ctx;
  const pad = new Group();
  pad.name = 'ink-pad';
  const tin = track(new MeshStandardMaterial({ color: '#3a3352', roughness: 0.4, metalness: 0.4 }));
  const { w, d, h } = PAD_3D;
  const base = new Mesh(track(new BoxGeometry(w + 3, h - 0.6, d + 3)), tin);
  base.position.y = (h - 0.6) / 2;
  const inkColor = INK.clone().lerp(ctx.accent, 0.55);
  const feltMat = track(
    new MeshStandardMaterial({ color: inkColor, roughness: 0.35, metalness: 0.05 }),
  );
  const felt = new Mesh(track(new BoxGeometry(w, 1.4, d)), feltMat);
  felt.position.y = h - 0.7;
  felt.name = 'pad-felt';
  // The lid, hinged at the back, standing open and leaning back a little.
  const lid = new Mesh(track(new BoxGeometry(w + 3, 0.8, d + 3)), tin);
  lid.position.set(
    0,
    ((d + 3) / 2) * Math.cos(0.25),
    -(d + 3) / 2 - ((d + 3) / 2) * Math.sin(0.25),
  );
  lid.rotation.x = Math.PI / 2 - 0.25;
  // A label on the lid in the accent.
  const label = new Mesh(
    track(new BoxGeometry(w - 4, 0.2, d - 5)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.6 })),
  );
  label.position.y = 0.5;
  lid.add(label);
  pad.add(base, felt, lid);
  pad.position.copy(world(PAD_3D.x, DESK_TOP, PAD_3D.z));
  return { pad, felt, feltMat };
}

/** The stamping board: a wooden slope that holds the stack of pages, with a lip at the bottom. */
function buildBoard(track: Track) {
  const board = new Group();
  board.name = 'stamp-board';
  board.position.copy(world(BOARD.x, BOARD.bottom, BOARD.z));
  board.rotation.x = -BOARD.lean;
  const wood = track(
    new MeshStandardMaterial({ color: '#9a7a5c', roughness: 0.8, flatShading: true }),
  );
  const slab = new Mesh(track(new BoxGeometry(BOARD.w, BOARD.h, 3)), wood);
  slab.position.set(0, BOARD.h / 2, -1.6);
  const lip = new Mesh(track(new BoxGeometry(BOARD.w, 2.4, 5)), wood);
  lip.position.set(0, 0.8, 1.6);
  // A leg under the back so the slope stands up.
  const prop = new Mesh(track(new BoxGeometry(BOARD.w - 8, 3, 30)), wood);
  prop.position.set(0, BOARD.h * 0.42, -14);
  prop.rotation.x = 1.0;
  board.add(slab, lip, prop);
  return board;
}

/** The wire tray where stamped pages land: a thin frame leaning back, on two feet. */
function buildTray(track: Track) {
  const tray = new Group();
  tray.name = 'stamp-tray';
  tray.position.copy(world(TRAY.x, TRAY.bottom, TRAY.z));
  tray.rotation.x = -TRAY.lean;
  const wire = track(
    new MeshStandardMaterial({ color: '#c7c2dc', roughness: 0.3, metalness: 0.6 }),
  );
  const W = PAGE_3D.w + 6;
  const H = PAGE_3D.h + 8;
  const rod = (len: number) => new Mesh(track(new CylinderGeometry(0.5, 0.5, len, 5)), wire);
  [-W / 2, W / 2].forEach((x) => {
    const side = rod(H);
    side.position.set(x, H / 2, 0);
    tray.add(side);
    const wall = rod(5);
    wall.position.set(x, 0, 2.5);
    wall.rotation.x = Math.PI / 2;
    tray.add(wall);
  });
  [0, H * 0.5, H].forEach((y) => {
    const cross = rod(W);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, y, 0);
    tray.add(cross);
  });
  const front = rod(W);
  front.rotation.z = Math.PI / 2;
  front.position.set(0, 0, 5);
  tray.add(front);
  const foot = new Mesh(track(new BoxGeometry(W, 2, 3)), wire);
  foot.position.set(0, H * 0.75, -16);
  foot.rotation.x = TRAY.lean;
  const back = rod(22);
  back.position.set(0, H * 0.85, -8);
  back.rotation.x = 0.9;
  tray.add(foot, back);
  return tray;
}

/** A rack at the back of the desk with three small stamps hanging off it; they rattle on each thump. */
function buildRack(ctx: PilotContext) {
  const { track } = ctx;
  const rack = new Group();
  rack.name = 'stamp-rack';
  const wood = track(
    new MeshStandardMaterial({ color: '#8a6a50', roughness: 0.8, flatShading: true }),
  );
  const post = (x: number) => {
    const m = new Mesh(track(new BoxGeometry(2.4, 30, 2.4)), wood);
    m.position.set(x, 15, 0);
    return m;
  };
  const bar = new Mesh(track(new BoxGeometry(40, 2.4, 3)), wood);
  bar.position.set(0, 29, 0);
  const foot = new Mesh(track(new BoxGeometry(44, 2, 10)), wood);
  foot.position.y = 1;
  rack.add(post(-19), post(19), bar, foot);
  const colours = [ctx.accent, new Color('#4cc9f0'), new Color('#ffc857')];
  const hung = colours.map((c, i) => {
    const pivot = new Group();
    pivot.position.set(-12 + i * 12, 28, 2);
    const handle = new Mesh(track(new CylinderGeometry(0.9, 1.1, 8, 6)), wood);
    handle.position.y = -5;
    const block = new Mesh(track(new BoxGeometry(5, 3, 4)), wood);
    block.position.y = -10;
    const rubber = new Mesh(
      track(new BoxGeometry(4.4, 1, 3.4)),
      track(new MeshStandardMaterial({ color: c, roughness: 0.6 })),
    );
    rubber.position.y = -12;
    pivot.add(handle, block, rubber);
    rack.add(pivot);
    return pivot;
  });
  rack.position.copy(world(176, DESK_TOP, -32));
  return { rack, hung };
}

/** A small desk lamp at the back, its shade turned toward the board, with a warm light and a soft cone. */
function buildLamp(track: Track) {
  const lamp = new Group();
  lamp.name = 'desk-lamp';
  const metal = track(
    new MeshStandardMaterial({
      color: '#ffc857',
      roughness: 0.4,
      metalness: 0.3,
      flatShading: true,
    }),
  );
  const base = new Mesh(track(new CylinderGeometry(7, 8, 2.4, 12)), metal);
  base.position.copy(world(LAMP.x, DESK_TOP - 1.2, LAMP.z));
  const pole = new Mesh(track(new CylinderGeometry(0.9, 0.9, 52, 6)), metal);
  pole.position.copy(world(LAMP.x, DESK_TOP - 27, LAMP.z));
  const arm = new Mesh(track(new CylinderGeometry(0.8, 0.8, 24, 6)), metal);
  arm.position.copy(world(LAMP.x - 10, DESK_TOP - 56, LAMP.z + 7));
  arm.rotation.set(0.5, 0, 1.1);
  const shade = new Mesh(
    track(new ConeGeometry(7, 9, 12, 1, true)),
    track(new MeshStandardMaterial({ color: '#ffc857', roughness: 0.5, side: DoubleSide })),
  );
  shade.position.copy(world(BULB.x + 3, BULB.y - 4, BULB.z));
  shade.rotation.set(0.35, 0, -0.6);
  const bulb = new Mesh(
    track(new SphereGeometry(2.4, 8, 6)),
    track(new MeshBasicMaterial({ color: '#fff4c9' })),
  );
  bulb.position.copy(world(BULB.x, BULB.y, BULB.z));
  const glow = new Mesh(
    track(new ConeGeometry(26, 60, 16, 1, true)),
    track(
      new MeshBasicMaterial({
        color: '#ffe3a3',
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  glow.position.copy(world(BULB.x - 9, BULB.y + 26, BULB.z + 6));
  glow.rotation.set(0.25, 0, -0.35);
  lamp.add(base, pole, arm, shade, bulb, glow);
  return lamp;
}

/**
 * One page: a thin box whose face is a canvas (the user's first page, and
 * its number once stamped), redrawn only when what it shows changes.
 */
function buildPage(
  ctx: PilotContext,
  img: { current: HTMLImageElement | null },
  label: string | null,
  position: NumberPosition,
) {
  const { track } = ctx;
  const W = PAGE_3D.w * PX;
  const H = PAGE_3D.h * PX;
  const { tex, g } = canvasTexture(track, W, H, () => {});
  const tint = hex(ctx.accent.clone().lerp(PAPER, 0.6));
  const ink = hex(INK.clone().lerp(ctx.accent, 0.55));
  const wetInk = hex(ctx.accent.clone().lerp(PAPER, 0.15));
  const spot = markSpot(position);
  let drawn = '';

  const paint = (stamped: boolean, wet: number) => {
    const key = `${stamped}:${wet.toFixed(1)}:${img.current ? 1 : 0}`;
    if (!g || key === drawn) return;
    drawn = key;
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, W, H);
    // The page itself, inset, leaving room for the number at the top or bottom.
    const x = 3.5 * PX;
    const y = 8 * PX;
    const w = W - 7 * PX;
    const h = H - 16 * PX;
    const pic = img.current;
    if (pic && pic.naturalWidth) {
      const k = Math.max(w / pic.naturalWidth, h / pic.naturalHeight);
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.drawImage(pic, x, y, pic.naturalWidth * k, pic.naturalHeight * k);
      g.restore();
    } else {
      g.fillStyle = tint;
      for (let l = 0; l < 7; l++) g.fillRect(x + 6, y + 10 + l * 26, l === 6 ? w * 0.5 : w - 12, 9);
    }
    g.strokeStyle = 'rgba(27,22,51,0.22)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, W - 3, H - 3);
    if (stamped && label) {
      const size = (label.length > 6 ? 4.6 : 6.4) * PX;
      g.font = `800 ${size}px "Bricolage Grotesque", system-ui, sans-serif`;
      g.textAlign = spot.x < 0 ? 'left' : spot.x > 0 ? 'right' : 'center';
      g.textBaseline = 'middle';
      const tx = (PAGE_3D.w / 2 + spot.x + (spot.x < 0 ? -3 : spot.x > 0 ? 3 : 0)) * PX;
      const ty = (PAGE_3D.h / 2 - spot.y) * PX;
      g.fillStyle = ink;
      g.fillText(label, tx, ty);
      // Fresh ink: a lighter, glossy layer that fades as it dries.
      if (wet > 0) {
        g.globalAlpha = wet;
        g.fillStyle = wetInk;
        g.fillText(label, tx - 1, ty - 1.5);
        g.globalAlpha = 1;
      }
    }
    tex.needsUpdate = true;
  };
  paint(false, 0);

  const edge = track(new MeshStandardMaterial({ color: '#e9e4f6', roughness: 0.9 }));
  const face = track(new MeshStandardMaterial({ map: tex as CanvasTexture, roughness: 0.85 }));
  const mesh = new Mesh(track(new BoxGeometry(PAGE_3D.w, PAGE_3D.h, PAGE_3D.t)), [
    edge,
    edge,
    edge,
    edge,
    face,
    edge,
  ]);
  return { mesh, paint };
}

/**
 * The numbering stamp, held by its handle with the rubber pointing down:
 * a knob above the paw, the handle, a block with a number plate on its
 * front and an inked rubber face at the bottom (the tip).
 */
function buildStamp(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  const wood = track(
    new MeshStandardMaterial({ color: '#b07a4f', roughness: 0.7, flatShading: true }),
  );
  const knob = new Mesh(
    track(new SphereGeometry(2.4, 8, 6)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.45, flatShading: true })),
  );
  knob.position.y = 2.6;
  const handle = new Mesh(track(new CylinderGeometry(0.85, 1.2, 7, 7)), wood);
  handle.position.y = -2.4;
  const block = new Mesh(track(new BoxGeometry(6.4, 3, 4)), wood);
  block.position.y = -7.4;
  const rubberMat = track(
    new MeshStandardMaterial({
      color: INK.clone().lerp(ctx.accent, 0.55),
      roughness: 0.5,
      metalness: 0,
    }),
  );
  const rubber = new Mesh(track(new BoxGeometry(5.8, 1.1, 3.4)), rubberMat);
  rubber.position.y = -9.45;
  rubber.name = 'stamp-rubber';
  // The number plate on the block's front: a canvas that flips to the next number.
  const plateTex = canvasTexture(track, 96, 48, () => {});
  const plate = new Mesh(
    track(new BoxGeometry(4.6, 2, 0.2)),
    track(new MeshStandardMaterial({ map: plateTex.tex, roughness: 0.6 })),
  );
  plate.position.set(0, -7.4, 2.1);
  plate.name = 'stamp-plate';
  group.add(knob, handle, block, rubber, plate);
  const tip = new Object3D();
  tip.position.y = -10;
  group.add(tip);
  let shown: string | null = '';
  const setPlate = (text: string) => {
    const g = plateTex.g;
    if (!g || text === shown) return false;
    shown = text;
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, 96, 48);
    g.fillStyle = hex(INK.clone().lerp(ctx.accent, 0.4));
    g.font = `800 ${text.length > 4 ? 22 : 30}px "Bricolage Grotesque", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 48, 26);
    plateTex.tex.needsUpdate = true;
    return true;
  };
  const tool: Tool = { group, tip };
  return { tool, rubberMat, plate, setPlate };
}

/**
 * A tally counter for the left paw: a little steel case with a window that
 * shows how many pages have their number, and a button that dips on each click.
 */
function buildClicker(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'tally-counter';
  const steel = track(
    new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.35, metalness: 0.5 }),
  );
  const body = new Mesh(track(new CylinderGeometry(2.6, 2.6, 1.8, 14)), steel);
  body.rotation.x = Math.PI / 2;
  const win = canvasTexture(track, 64, 32, () => {});
  const screen = new Mesh(
    track(new BoxGeometry(3, 1.4, 0.2)),
    track(new MeshBasicMaterial({ map: win.tex })),
  );
  screen.position.set(0, 0.2, 0.95);
  const button = new Mesh(
    track(new CylinderGeometry(0.7, 0.7, 1.4, 8)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5 })),
  );
  button.position.y = 3;
  const ring = new Mesh(track(new CylinderGeometry(1.2, 1.2, 0.5, 10, 1, true)), steel);
  ring.position.set(0, -2.9, 0);
  group.add(body, screen, button, ring);
  // Held by its ring, the window facing out.
  group.position.set(0, 2.6, 0);
  group.rotation.x = Math.PI;
  let shown = -1;
  return {
    group,
    button,
    show(count: number) {
      const g = win.g;
      if (!g || count === shown) return;
      shown = count;
      g.fillStyle = '#1b1633';
      g.fillRect(0, 0, 64, 32);
      g.fillStyle = '#fbf9ff';
      g.font = '700 24px ui-monospace, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(count).padStart(3, '0'), 32, 17);
      win.tex.needsUpdate = true;
    },
  };
}

/** Builds the Page numbers scene's 3D cast and returns its per-frame update. */
export function stampPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const n = pageCount(ctx.slices);
  const labels = ctx.labels;
  const position = ctx.position ?? 'bottom-center';
  const labelOf = (i: number) => (labels ? (labels[i] ?? null) : String(i + 1));
  const numbered = (i: number) => labelOf(i) !== null;
  /** How many of the first `count` pages carry a number. */
  const numberedBy = (count: number) =>
    Array.from({ length: count }, (_, i) => i).filter(numbered).length;
  const spot = markSpot(position);

  ctx.scene.add(buildDesk(track));
  const { pad, felt, feltMat } = buildPad(ctx);
  ctx.scene.add(pad);
  ctx.scene.add(buildBoard(track));
  ctx.scene.add(buildTray(track));
  const { rack, hung } = buildRack(ctx);
  ctx.scene.add(rack);
  ctx.scene.add(buildLamp(track));
  const warm = new Color('#ffcf8a');
  const light = new PointLight(warm, 900, 160, 1.6);
  light.position.copy(world(BULB.x - 4, BULB.y + 8, BULB.z + 10));
  ctx.scene.add(light);

  // The pages: one shared picture, each page its own face canvas.
  const img: { current: HTMLImageElement | null } = { current: null };
  const pages = Array.from({ length: n }, (_, i) => {
    const page = buildPage(ctx, img, labelOf(i), position);
    page.mesh.name = `stamp-page-${i}`;
    ctx.scene.add(page.mesh);
    return page;
  });
  const url = ctx.thumbs[0];
  if (url) {
    const im = new Image();
    im.onload = () => {
      img.current = im;
    };
    im.src = url;
  }
  const boardQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -BOARD.lean);
  const trayQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -TRAY.lean);
  const spin = new Quaternion();
  const Z = new Vector3(0, 0, 1);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, STAMP_TURN, 0);
  ctx.scene.add(fox.root);

  const stamp = buildStamp(ctx);
  stamp.tool.tip.name = 'stamp-face';
  stamp.tool.group.scale.setScalar(STAMP_SIZE);
  fox.gripR.add(stamp.tool.group);
  const stampRest = {
    pos: stamp.tool.group.position.clone(),
    q: stamp.tool.group.quaternion.clone(),
    s: stamp.tool.group.scale.clone(),
  };
  const clicker = buildClicker(ctx);
  fox.gripL.add(clicker.group);
  const rubberBase = (stamp.rubberMat.color as Color).clone();
  const rubberWet = rubberBase.clone().lerp(ctx.accent, 0.5).lerp(PAPER, 0.15);

  // The thump: a ring of ink spreading on the page, and specks flying off.
  const ring = new Mesh(
    track(new RingGeometry(3, 4.2, 20)),
    track(
      new MeshBasicMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  ring.name = 'thump-ring';
  ctx.scene.add(ring);
  const specks = buildPoints(SPECKS, 2.2, ctx.accent.clone().lerp(INK, 0.3), track, false);
  specks.points.visible = false;
  ctx.scene.add(specks.points);
  const motes = buildPoints(MOTES, 2.2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const target = new Vector3();
  const aim = new Vector3();
  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const boardAim = new Vector3(-0.15, -Math.sin(BOARD.lean), -Math.cos(BOARD.lean)).normalize();
  const padAim = new Vector3(-0.12, -1, -0.15).normalize();
  let x = STAMP_HOME;
  let walked = 0;
  let lastStamped = 0;
  let thumpAt = -10;
  let thumpPage = 0;
  let wasIn = false;
  let dabAt = -10;
  let plateFlip = 1;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let parked = false;
  const wetUntil = new Array<number>(n).fill(-1);

  /** Sets the stamp down standing on its pad. */
  const park = () => {
    if (parked) return;
    parked = true;
    ctx.scene.attach(stamp.tool.group);
    stamp.tool.group.quaternion.identity();
    stamp.tool.group.updateMatrixWorld(true);
    const p = padPoint();
    tmp.set(p.x, p.y, p.z).sub(stamp.tool.tip.getWorldPosition(new Vector3()));
    stamp.tool.group.position.add(tmp);
  };
  const unpark = () => {
    if (!parked) return;
    parked = false;
    fox.gripR.add(stamp.tool.group);
    stamp.tool.group.position.copy(stampRest.pos);
    stamp.tool.group.quaternion.copy(stampRest.q);
    stamp.tool.group.scale.copy(stampRest.s);
  };

  return {
    update(progress, t, dt) {
      const plan = stampPlan(progress, n, position, numbered);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = stampFinale(Math.max(0, finaleFor));
      if (!finale) {
        from = null;
        unpark();
      }

      // A new number on a page: note the thump (a replay or a jump back clears them).
      if (plan.stamped < lastStamped) wetUntil.fill(-1);
      if (plan.stamped > lastStamped) {
        const i = plan.stamped - 1;
        if (numbered(i)) {
          thumpAt = t;
          thumpPage = i;
          wetUntil[i] = t + WET_FOR;
        }
      }
      lastStamped = plan.stamped;

      const age0 = t - thumpAt;

      // Shuffle along the floor in front of the desk.
      const goal = finale ? STAMP_HOME : plan.standX;
      const before = x;
      x = follow(x, goal, finale ? 5 : 9, dt);
      if (!finale) x = Math.min(goal + 3, Math.max(goal - 3, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, STAMP_FLOOR - beats.hop * 6 * beats.cheer, STAMP_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: the rubber face on its target, the handle square to the pad or the board.
      const k = Math.min(1, Math.max(0, (plan.face.x - PAD_3D.x) / (BOARD.x - 18 - PAD_3D.x)));
      const blend = k * k * (3 - 2 * k);
      if (!finale || beats.park < 1) {
        if (finale) {
          const end = onBoard(spot.x, spot.y, stackOff(n - 1, n) + 0.25);
          const p = padPoint();
          const e = beats.park;
          target.set(end.x, end.y, end.z).lerp(tmp.set(p.x, p.y, p.z), e);
          target.y += Math.sin(e * Math.PI) * 18;
          aim.copy(boardAim).lerp(padAim, e).normalize();
        } else {
          target.set(plan.face.x, plan.face.y, plan.face.z);
          aim.copy(padAim).lerp(boardAim, blend).normalize();
        }
        reachWithTip(fox, 'R', stamp.tool, target, aim);
        if (finale && beats.park >= 1 - 1e-6) park();
      } else {
        park();
        holdAt(fox, 'R', tmp.set(8, 13, 8), UP);
      }

      // Left paw: the tally counter held up by the chest, nudged up on each click.
      const click = age0 >= 0 && age0 < 0.25 ? Math.sin((age0 / 0.25) * Math.PI) : 0;
      holdAt(fox, 'L', tmp.set(REST_L.x, REST_L.y + click * 1.2, REST_L.z), tmp2.set(0, -1, 0.35));

      if (finale && from) {
        // Ease out of the last stamping pose, then into a cheer.
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }

      // Pip watches the stamp; a little head shake over a page that keeps no number.
      fox.root.updateMatrixWorld(true);
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const lx = finale ? TRAY.x : plan.face.x;
        const ly = finale ? TRAY.bottom - 30 : -plan.face.y;
        const shake = plan.skip && (plan.step === 'aim' || plan.step === 'thump');
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.2, -(ly - 90) / 120)),
          Math.max(-0.4, Math.min(0.5, (lx - x) / 140)) + (shake ? Math.sin(t * 16) * 0.28 : 0),
          0,
        );
      }
      const perk = finale ? 0.18 : plan.step === 'thump' ? 0.1 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The stamp: its number plate shows the page in hand and flips when that changes;
      // the rubber glistens after a dab and dulls after a thump.
      const showing = finale ? labelOf(n - 1) : labelOf(plan.page);
      if (stamp.setPlate(showing ?? '-')) plateFlip = 0;
      plateFlip = Math.min(1, plateFlip + dt * 5);
      stamp.plate.scale.y = Math.max(0.05, Math.abs(Math.cos(plateFlip * Math.PI)));
      (stamp.rubberMat.color as Color).copy(rubberBase).lerp(rubberWet, plan.ink);

      // The tally counter clicks up with each numbered page.
      clicker.show(numberedBy(plan.stamped));
      clicker.button.position.y = 3 - click * 0.8;

      // The pad: the felt gives under a dab, and ink spits up as it lifts.
      felt.scale.y = 1 - plan.press * 0.45;
      felt.position.y = PAD_3D.h - 0.7 - plan.press * 0.35;
      if (plan.inPad && !wasIn) dabAt = t;
      wasIn = plan.inPad;
      feltMat.roughness = 0.35 - Math.max(0, 0.2 - (t - dabAt) * 0.3);

      // The pages: in the stack, flying to the tray, or in the tray (squared up in the finale).
      pages.forEach((page, i) => {
        const at = pageAt(i, progress, n, finaleFor);
        const m = page.mesh;
        if (at.where === 'stack') {
          const p = onBoard(0, 0, stackOff(i, n) - PAGE_3D.t / 2);
          m.position.set(p.x + (i % 2 ? 0.4 : -0.4), p.y, p.z);
          m.quaternion.copy(boardQ);
        } else if (at.where === 'fly') {
          const p = flightAt(i, n, at.k);
          m.position.set(p.x, p.y, p.z);
          spin.setFromAxisAngle(Z, Math.sin(at.k * Math.PI) * 0.6);
          m.quaternion.slerpQuaternions(boardQ, trayQ, at.k).multiply(spin);
        } else {
          const p = onTray(0, 0, trayOff(i) - PAGE_3D.t / 2);
          const messy = (1 - beats.square) * (hash(i + 3) - 0.5);
          m.position.set(p.x + messy * 3, p.y, p.z);
          spin.setFromAxisAngle(Z, messy * 0.16);
          m.quaternion.copy(trayQ).multiply(spin);
        }
        const wet = Math.max(0, (wetUntil[i] ?? -1) - t) / WET_FOR;
        page.paint(plan.stamped > i, wet);
      });

      // The thump: ink ring and specks on the page, a jolt through the rack's stamps.
      const age = age0;
      const ringOn = age >= 0 && age < 0.45 && !finale;
      const ringMat = ring.material as MeshBasicMaterial;
      ringMat.opacity = ringOn ? 0.75 * (1 - age / 0.45) : 0;
      if (ringOn) {
        const c = onBoard(spot.x, spot.y, stackOff(thumpPage, n) + 0.6);
        ring.position.set(c.x, c.y, c.z);
        ring.quaternion.copy(boardQ);
        ring.scale.setScalar(1 + age * 5);
      }
      specks.points.visible = age >= 0 && age < 0.5;
      if (specks.points.visible) {
        const c = onBoard(spot.x, spot.y, stackOff(thumpPage, n) + 1);
        for (let i = 0; i < SPECKS; i++) {
          const a = hash(i + 11) * Math.PI * 2;
          const r = 4 + age * (24 + hash(i + 31) * 20);
          specks.set(
            i,
            c.x + Math.cos(a) * r,
            c.y + Math.sin(a) * r * 0.5 + age * 10 - age * age * 40,
            c.z + 2,
          );
        }
        specks.mat.opacity = 1 - age / 0.5;
        specks.done();
      }
      hung.forEach((h, i) => {
        const jolt = age >= 0 ? Math.exp(-age * 4) * Math.sin(age * 18 + i) * 0.25 : 0;
        h.rotation.z = jolt + Math.sin(t * 1.1 + i) * 0.02;
      });

      // Dust drifting in the lamp's light, which brightens a touch on each thump.
      light.intensity = 900 + (age >= 0 && age < 0.3 ? (0.3 - age) * 900 : 0);
      for (let i = 0; i < MOTES; i++) {
        const kk = (t * 0.05 + hash(i)) % 1;
        const a = t * 0.4 + i * 1.7;
        motes.set(
          i,
          BULB.x - 28 + hash(i + 7) * 40 + Math.sin(a) * 4,
          -(BULB.y + 62) + kk * 56,
          BULB.z + 12 + Math.cos(a) * 6,
        );
      }
      motes.mat.opacity = 0.5 + Math.sin(t * 1.3) * 0.15;
      motes.done();

      // Finale sparkles over the squared pile.
      sparks.points.visible = finale && beats.square > 0.5;
      if (sparks.points.visible) {
        const s = Math.max(0, finaleFor - 0.6);
        const top = onTray(0, 0, trayOff(n - 1) + 4);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 6 + Math.min(1, s * 1.6) * (12 + hash(i + 70) * 14);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 10;
          sparks.set(i, top.x + Math.cos(a) * r, top.y + Math.sin(a) * r * 0.7 + rise, top.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }
    },
  };
}
