/*
 * Fill form scene in 3D. A clipboard with the user's form leans on a little
 * easel on a writing table; a gooseneck lamp warms it from the back right
 * with dust drifting in its light. On the table: a pencil sharpener with
 * curls of shavings round it, pink eraser crumbs and a neat stack of forms
 * already done. Pip stands to the left in a green see-through eyeshade, a pink
 * eraser in its left paw, gripping a pencil longer than it is tall.
 *
 * Write: Pip works down the form, the pencil's point laying down one loopy
 * line of handwriting per answer in step with the work (graphite dust falls
 * off the point), shuffling right as each line grows and back for the next;
 * between rows the pencil lifts and travels down. A row that is finished
 * gives off a little sparkle. The last row gets its box ticked, and Pip's
 * ears perk up. Press: Pip runs the point back down the answers just off
 * the paper to check them over (when the answers are being locked in, each
 * field box melts into the paper as the point passes, with a shimmer), then
 * stands the pencil up. Finale: the pencil goes up in a cheer, a glint runs
 * across the eyeshade, sparkles round the board and Pip hops. The numbers
 * live in pencilPlan.ts.
 */
import {
  AdditiveBlending,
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
  PlaneGeometry,
  PointLight,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash, pageTexture } from './props3d';
import { aliveness, world, type Pilot, type PilotContext } from './pilot';
import {
  BOARD_3D,
  FIELD_3D,
  LINE_LEN,
  PENCIL_BUTT,
  PENCIL_FLOOR,
  PENCIL_SCALE as S,
  PENCIL_TIP,
  PENCIL_TURN,
  PIP_Z,
  ROW_COUNT,
  ROW_V,
  SHEET_3D,
  TABLE,
  TICK_BOX,
  fieldChecked,
  linePoint,
  onBoard,
  pencilFinale,
  pencilPlan,
  type Pt3,
} from './pencilPlan';

/** Canvas pixels per board unit on the form. */
const PX = 5;
const DUST = 16;
const MOTES = 14;
const SPARKS = 18;
const ROW_SPARKS = 8;
const INK = '#2b2440';
const PAPER = new Color('#fffdf7');
const WOOD = new Color('#b08a62');
const PINK = new Color('#ff9fb3');
/** The lamp at the back right, and its bulb (shade turned toward the board). */
const LAMP = { x: 292, z: -22 };
const BULB = { x: 270, y: 70, z: -8 };
/** Where the left paw holds the eraser, by the chest (body space). */
const ERASER_REST = new Vector3(-6, 14, 9);
/** Where the right paw holds the pencil standing up once the work is done (body space). */
const PAW_UP = new Vector3(5, 15, 9);
/** The pencil stood up, leaning a little toward the board. */
const AIM_UP = new Vector3(0.25, 1, 0.15).normalize();
const DOWN = new Vector3(0, -1, 0);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const v3 = (p: Pt3, out = new Vector3()) => out.set(p.x, p.y, p.z);
const css = (c: Color, a = 1) =>
  `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;

/** A rounded box path, or a plain one where the canvas has no roundRect. */
function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

/** A group placed and tipped like the board: x across, y up its face, z out of it. */
function boardFrame() {
  const g = new Group();
  g.position.copy(world(BOARD_3D.x, BOARD_3D.bottom, BOARD_3D.z));
  g.rotation.x = -BOARD_3D.lean;
  return g;
}

/** The writing table: a wooden top running off the right edge on four legs down to the floor. */
function buildTable(track: Track) {
  const table = new Group();
  table.name = 'form-table';
  const wood = track(
    new MeshStandardMaterial({ color: '#7a6394', roughness: 0.8, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#4b3d63', roughness: 0.9, flatShading: true }),
  );
  const w = TABLE.x1 - TABLE.x0;
  const d = TABLE.front - TABLE.back;
  const mid = (TABLE.x0 + TABLE.x1) / 2;
  const top = new Mesh(track(new BoxGeometry(w, 4, d)), wood);
  top.position.set(mid, -(TABLE.top + 2), (TABLE.front + TABLE.back) / 2);
  const apron = new Mesh(track(new BoxGeometry(w - 8, 5, 1.5)), dark);
  apron.position.set(mid + 4, -(TABLE.top + 6.5), TABLE.front - 3);
  table.add(top, apron);
  const legH = PENCIL_FLOOR - TABLE.top - 4;
  [
    [TABLE.x0 + 5, TABLE.front - 4],
    [TABLE.x0 + 5, TABLE.back + 4],
  ].forEach(([x = 0, z = 0]) => {
    const leg = new Mesh(track(new BoxGeometry(3.5, legH, 3.5)), dark);
    leg.position.set(x, -(TABLE.top + 4 + legH / 2), z);
    table.add(leg);
  });
  return table;
}

/**
 * The clipboard on its easel: the board, the form sheet with the user's page
 * showing faintly through, the form's own canvas on top (fields, writing and
 * tick), a steel clip and the easel's ledge and back strut.
 */
function buildBoard(ctx: PilotContext) {
  const { track } = ctx;
  const { w, h } = BOARD_3D;
  const frame = boardFrame();
  frame.name = 'form-board';
  const board = new Mesh(
    track(new BoxGeometry(w, h, 1.6)),
    track(new MeshStandardMaterial({ color: WOOD, roughness: 0.7, flatShading: true })),
  );
  board.position.set(0, h / 2, -0.8);
  const sheetW = w - SHEET_3D.inset * 2;
  const sheet = new Mesh(
    track(new PlaneGeometry(sheetW, SHEET_3D.h)),
    track(new MeshStandardMaterial({ color: PAPER, roughness: 0.85 })),
  );
  sheet.position.set(0, SHEET_3D.bottom + SHEET_3D.h / 2, 0.05);
  const page = new Mesh(
    track(new PlaneGeometry(sheetW - 3, SHEET_3D.h - 3)),
    track(
      new MeshBasicMaterial({
        map: pageTexture(ctx.thumbs[0], track, ctx.accent),
        transparent: true,
        opacity: ctx.thumbs[0] ? 0.22 : 0.4,
        depthWrite: false,
      }),
    ),
  );
  page.position.set(0, SHEET_3D.bottom + SHEET_3D.h / 2, 0.1);
  page.name = 'form-page';
  frame.add(board, sheet, page);

  const steel = track(
    new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.25, metalness: 0.7 }),
  );
  const clip = new Group();
  clip.name = 'board-clip';
  const plate = new Mesh(track(new BoxGeometry(22, 5, 1.6)), steel);
  plate.position.set(0, h - 4, 0.9);
  const roll = new Mesh(track(new CylinderGeometry(1.2, 1.2, 24, 8)), steel);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, h - 1.5, 1.6);
  const ring = new Mesh(track(new TorusGeometry(3, 0.6, 6, 12, Math.PI)), steel);
  ring.position.set(0, h + 0.5, 0.9);
  clip.add(plate, roll, ring);
  frame.add(clip);

  // The easel: a ledge the board stands on and a strut behind.
  const wood = track(
    new MeshStandardMaterial({ color: '#9a7a5c', roughness: 0.8, flatShading: true }),
  );
  const ledge = new Mesh(track(new BoxGeometry(w + 6, 3, 6)), wood);
  ledge.position.set(0, -1.5, 1.5);
  frame.add(ledge);
  const strut = new Mesh(track(new BoxGeometry(5, h * 0.75, 2)), wood);
  strut.position.copy(world(BOARD_3D.x, TABLE.top - h * 0.3, BOARD_3D.z - h * 0.42));
  strut.rotation.x = 0.55;
  return { frame, strut };
}

/** The form's own face: field boxes, the handwriting, the tick boxes and the tick, redrawn as they change. */
function formCanvas(track: Track, accent: Color) {
  const sheetW = BOARD_3D.w - SHEET_3D.inset * 2;
  const w = Math.round(sheetW * PX);
  const h = Math.round(SHEET_3D.h * PX);
  const face = canvasTexture(track, w, h, () => {});
  // Board (u, v) to canvas pixels.
  const px = (u: number, v: number) => ({
    x: (u + sheetW / 2) * PX,
    y: (SHEET_3D.bottom + SHEET_3D.h - v) * PX,
  });
  const tint = css(accent.clone().lerp(PAPER, 0.74));
  const edge = css(accent);
  let drawn = '';

  /** done: each row's share written; melt: each field box's fade (0 there, 1 gone). */
  const draw = (done: readonly number[], melt: readonly number[]) => {
    const g = face.g;
    const key = done.map((d) => Math.round(d * 120)).join() + melt.map((m) => Math.round(m * 20));
    if (!g || key === drawn) return;
    drawn = key;
    g.clearRect(0, 0, w, h);
    // The form's heading bar and a line of small print.
    g.fillStyle = css(accent, 0.85);
    g.fillRect(4.5 * PX, 4 * PX, 20 * PX, 3.2 * PX);
    g.fillStyle = 'rgba(120,110,150,0.45)';
    g.fillRect(4.5 * PX, 8.6 * PX, 34 * PX, 1.4 * PX);

    for (let i = 0; i < ROW_COUNT; i++) {
      const fade = 1 - (melt[i] ?? 0);
      const v = ROW_V[i] ?? 0;
      // The question above each answer, as a grey bar.
      g.fillStyle = 'rgba(120,110,150,0.5)';
      if (i < 3) {
        const q = px(FIELD_3D.u, v + FIELD_3D.h / 2 + 3.2);
        g.fillRect(q.x, q.y, (12 + i * 4) * PX, 1.5 * PX);
        const top = px(FIELD_3D.u, v + FIELD_3D.h / 2);
        g.globalAlpha = fade;
        g.fillStyle = tint;
        g.strokeStyle = edge;
        g.lineWidth = 3;
        g.beginPath();
        box(g, top.x, top.y, FIELD_3D.w * PX, FIELD_3D.h * PX, 8);
        g.fill();
        g.stroke();
        g.globalAlpha = 1;
      } else {
        TICK_BOX.u.forEach((u, j) => {
          const s = TICK_BOX.size;
          const top = px(u, v + s / 2);
          g.globalAlpha = fade;
          g.fillStyle = tint;
          g.strokeStyle = edge;
          g.lineWidth = 3;
          g.beginPath();
          box(g, top.x, top.y, s * PX, s * PX, 7);
          g.fill();
          g.globalAlpha = Math.max(fade, 0.35);
          g.stroke();
          g.globalAlpha = 1;
          g.fillStyle = 'rgba(120,110,150,0.5)';
          const l = px(u + s + 2, v + 0.8);
          g.fillRect(l.x, l.y, (j ? 10 : 12) * PX, 1.6 * PX);
        });
      }

      // The writing, as far as it has got.
      const d = done[i] ?? 0;
      if (d <= 0) continue;
      g.strokeStyle = INK;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = i < 3 ? 4.2 : 6;
      g.beginPath();
      const steps = i < 3 ? Math.max(2, Math.ceil(d * 90)) : Math.max(2, Math.ceil(d * 24));
      for (let s = 0; s <= steps; s++) {
        const q = linePoint(i, (d * s) / steps);
        const at = px(q.u, q.v);
        if (s === 0) g.moveTo(at.x, at.y);
        else g.lineTo(at.x, at.y);
      }
      g.stroke();
    }
    face.tex.needsUpdate = true;
  };
  const mesh = new Mesh(
    track(new PlaneGeometry(sheetW, SHEET_3D.h)),
    track(
      new MeshStandardMaterial({
        map: face.tex,
        transparent: true,
        roughness: 0.6,
        depthWrite: false,
      }),
    ),
  );
  mesh.name = 'form-face';
  mesh.position.set(0, SHEET_3D.bottom + SHEET_3D.h / 2, 0.18);
  return { mesh, draw };
}

/**
 * The giant pencil: a hexagonal barrel in the accent with a lighter stripe,
 * a sharpened wooden cone and a graphite point below the paw, and a steel
 * ferrule and pink eraser above it. Points along -y out of the fist, as the
 * shared props do; `tip` is the point and `butt` the eraser's end.
 */
function buildPencil(accent: Color, track: Track): Tool & { butt: Object3D } {
  const group = new Group();
  group.name = 'giant-pencil';
  const mat = (color: Color | string, rough = 0.6) =>
    track(new MeshStandardMaterial({ color, roughness: rough, flatShading: true }));
  const coneAt = PENCIL_TIP - 8.5;
  const barrelLen = coneAt + PENCIL_BUTT - 3;
  const barrel = new Mesh(track(new CylinderGeometry(2.2, 2.2, barrelLen, 6)), mat(accent, 0.45));
  barrel.position.y = (PENCIL_BUTT - 3 - coneAt) / 2;
  const stripe = new Mesh(
    track(new BoxGeometry(0.4, barrelLen * 0.7, 1.6)),
    mat(accent.clone().lerp(PAPER, 0.55), 0.4),
  );
  stripe.position.set(1.95, barrel.position.y, 0);
  const wood = new Mesh(track(new ConeGeometry(2.2, 7, 6)), mat('#f3d9b1', 0.8));
  wood.rotation.x = Math.PI;
  wood.position.y = -coneAt - 3.5;
  const lead = new Mesh(track(new ConeGeometry(0.75, 2, 6)), mat(INK, 0.3));
  lead.rotation.x = Math.PI;
  lead.position.y = -PENCIL_TIP + 1;
  const ferrule = new Mesh(
    track(new CylinderGeometry(2.35, 2.35, 3.4, 10)),
    track(new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.25, metalness: 0.7 })),
  );
  ferrule.position.y = PENCIL_BUTT - 1.3;
  const eraser = new Mesh(track(new CylinderGeometry(2.2, 2.2, 3, 10)), mat(PINK, 0.85));
  eraser.position.y = PENCIL_BUTT + 1.3;
  group.add(barrel, stripe, wood, lead, ferrule, eraser);
  const tip = new Object3D();
  tip.name = 'pencil-tip';
  tip.position.y = -PENCIL_TIP;
  const butt = new Object3D();
  butt.position.y = PENCIL_BUTT + 2.8;
  group.add(tip, butt);
  return { group, tip, butt };
}

/**
 * A green see-through eyeshade, the kind people wear for paperwork: a band
 * round Pip's head and a brim curving out over the eyes. Returns it and a
 * glint plane that runs across the brim in the finale.
 */
function buildEyeshade(fox: Fox, track: Track) {
  const shade = new Group();
  shade.name = 'eyeshade';
  const band = new Mesh(
    track(new TorusGeometry(9.6, 0.7, 6, 24)),
    track(new MeshStandardMaterial({ color: '#1f7a55', roughness: 0.6, flatShading: true })),
  );
  band.rotation.x = Math.PI / 2;
  // An open arc of a cone, facing forward (theta 0 is +z), wider at its rim.
  const brim = new Mesh(
    track(new CylinderGeometry(9.8, 15.5, 3.2, 18, 1, true, -1.15, 2.3)),
    track(
      new MeshStandardMaterial({
        color: '#3ddc97',
        roughness: 0.2,
        transparent: true,
        opacity: 0.55,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  brim.name = 'eyeshade-brim';
  brim.position.y = -1.4;
  const edge = new Mesh(
    track(new TorusGeometry(15.5, 0.35, 4, 18, 2.3)),
    track(new MeshStandardMaterial({ color: '#1f7a55', roughness: 0.6 })),
  );
  edge.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.15);
  edge.position.y = -3;
  const glint = new Mesh(
    track(new PlaneGeometry(1.4, 3.6)),
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    ),
  );
  glint.rotation.z = -0.5;
  shade.add(band, brim, edge, glint);
  shade.position.set(0, 23.5, 0.6);
  shade.rotation.x = 0.12;
  fox.head.add(shade);
  return { shade, glint };
}

/** The pink eraser block held in the left paw. */
function buildEraser(track: Track) {
  const eraser = new Group();
  eraser.name = 'eraser';
  const block = new Mesh(
    track(new BoxGeometry(3.2, 4.6, 2.2)),
    track(new MeshStandardMaterial({ color: PINK, roughness: 0.9, flatShading: true })),
  );
  block.position.y = -1.6;
  const worn = new Mesh(
    track(new BoxGeometry(3.25, 1, 2.25)),
    track(new MeshStandardMaterial({ color: '#f07c95', roughness: 0.9, flatShading: true })),
  );
  worn.position.y = -3.6;
  eraser.add(block, worn);
  return eraser;
}

/**
 * Things on the table: a pencil sharpener with curls of shavings round it,
 * eraser crumbs, and a neat stack of forms already done.
 */
function buildTableTop(ctx: PilotContext) {
  const { track } = ctx;
  const top = new Group();
  top.name = 'form-table-top';
  const metal = track(
    new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.3, metalness: 0.6 }),
  );
  const sharpener = new Group();
  sharpener.name = 'sharpener';
  const body = new Mesh(track(new BoxGeometry(7, 5, 5)), metal);
  body.position.y = 2.5;
  const hole = new Mesh(
    track(new CylinderGeometry(1.4, 1.4, 0.6, 10)),
    track(new MeshBasicMaterial({ color: '#1b1633' })),
  );
  hole.rotation.z = Math.PI / 2;
  hole.position.set(-3.6, 3, 0);
  sharpener.add(body, hole);
  sharpener.position.copy(world(270, TABLE.top, 8));
  sharpener.rotation.y = -0.4;
  top.add(sharpener);
  const shaving = track(
    new MeshStandardMaterial({ color: '#f3d9b1', roughness: 0.9, side: DoubleSide }),
  );
  const rim = track(
    new MeshStandardMaterial({ color: ctx.accent, roughness: 0.6, side: DoubleSide }),
  );
  [
    [258, 12, 0.2],
    [262, 4, 1.4],
    [281, 13, 2.2],
    [252, 7, 3.1],
  ].forEach(([x = 0, z = 0, turn = 0], i) => {
    const curl = new Mesh(track(new TorusGeometry(1.8, 0.5, 4, 10, Math.PI * 1.4)), shaving);
    curl.position.copy(world(x, TABLE.top - 0.6, z));
    curl.rotation.set(Math.PI / 2 - 0.3, turn, 0);
    const edge = new Mesh(track(new TorusGeometry(2.3, 0.15, 3, 10, Math.PI * 1.4)), rim);
    edge.position.copy(curl.position);
    edge.rotation.copy(curl.rotation);
    curl.name = `shaving-${i}`;
    top.add(curl, edge);
  });
  const crumb = track(new MeshStandardMaterial({ color: PINK, roughness: 0.9, flatShading: true }));
  for (let i = 0; i < 6; i++) {
    const bit = new Mesh(track(new BoxGeometry(0.9, 0.6, 0.8)), crumb);
    bit.position.copy(world(180 + hash(i + 3) * 26, TABLE.top - 0.3, 6 + hash(i + 9) * 10));
    bit.rotation.y = hash(i) * 3;
    top.add(bit);
  }
  const stack = new Group();
  stack.name = 'done-forms';
  const paper = track(new MeshStandardMaterial({ color: PAPER, roughness: 0.85 }));
  for (let i = 0; i < 5; i++) {
    const sheet = new Mesh(track(new BoxGeometry(24, 0.8, 18)), paper);
    sheet.position.set((hash(i) - 0.5) * 1.6, 0.4 + i * 0.85, (hash(i + 4) - 0.5) * 1.6);
    sheet.rotation.y = (hash(i + 2) - 0.5) * 0.12;
    stack.add(sheet);
  }
  const band = new Mesh(
    track(new BoxGeometry(24.4, 1.2, 2.4)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.6 })),
  );
  band.position.set(0, 2.4, 0);
  stack.add(band);
  stack.position.copy(world(292, TABLE.top, -10));
  stack.rotation.y = 0.25;
  top.add(stack);
  return top;
}

/** A gooseneck lamp at the back right, its shade bent toward the board, with a soft cone of light. */
function buildLamp(track: Track) {
  const lamp = new Group();
  lamp.name = 'form-lamp';
  const metal = track(
    new MeshStandardMaterial({
      color: '#3ddc97',
      roughness: 0.4,
      metalness: 0.3,
      flatShading: true,
    }),
  );
  const base = new Mesh(track(new CylinderGeometry(6, 7, 2.4, 12)), metal);
  base.position.copy(world(LAMP.x, TABLE.top - 1.2, LAMP.z));
  lamp.add(base);
  // The gooseneck: a few short segments bending over toward the board.
  const seg = track(new CylinderGeometry(0.9, 0.9, 12, 6));
  [
    { x: LAMP.x, y: TABLE.top - 8, z: LAMP.z, rz: 0 },
    { x: LAMP.x - 1.5, y: TABLE.top - 19, z: LAMP.z + 2, rz: 0.25 },
    { x: LAMP.x - 5, y: TABLE.top - 29, z: LAMP.z + 4.5, rz: 0.55 },
    { x: LAMP.x - 11, y: TABLE.top - 37, z: LAMP.z + 7, rz: 0.95 },
  ].forEach(({ x, y, z, rz }) => {
    const part = new Mesh(seg, metal);
    part.position.copy(world(x, y, z));
    part.rotation.set(0.2, 0, rz);
    lamp.add(part);
  });
  const shade = new Mesh(
    track(new ConeGeometry(6.5, 9, 12, 1, true)),
    track(new MeshStandardMaterial({ color: '#3ddc97', roughness: 0.5, side: DoubleSide })),
  );
  shade.position.copy(world(BULB.x + 3, BULB.y - 3, BULB.z));
  shade.rotation.set(0.35, 0, 0.75);
  const bulb = new Mesh(
    track(new SphereGeometry(2.2, 8, 6)),
    track(new MeshBasicMaterial({ color: '#fff4c9' })),
  );
  bulb.position.copy(world(BULB.x, BULB.y, BULB.z));
  const glow = new Mesh(
    track(new ConeGeometry(26, 56, 16, 1, true)),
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
  glow.position.copy(world(BULB.x - 16, BULB.y + 22, BULB.z + 8));
  glow.rotation.set(0.25, 0, 0.6);
  lamp.add(shade, bulb, glow);
  return lamp;
}

/** Builds the Fill form scene's 3D cast and returns its per-frame update. */
export function pencilPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const flatten = Boolean(ctx.flatten);

  ctx.scene.add(buildTable(track));
  const board = buildBoard(ctx);
  ctx.scene.add(board.frame, board.strut);
  const form = formCanvas(track, ctx.accent);
  board.frame.add(form.mesh);
  ctx.scene.add(buildTableTop(ctx));
  ctx.scene.add(buildLamp(track));
  const warm = new Color('#ffcf8a');
  const light = new PointLight(warm, 900, 160, 1.6);
  light.position.copy(world(BULB.x - 10, BULB.y + 12, BULB.z + 14));
  ctx.scene.add(light);

  // A shimmer that runs along a field as it melts into the paper.
  const shimmer = new Mesh(
    track(new PlaneGeometry(3, FIELD_3D.h + 2)),
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    ),
  );
  shimmer.name = 'field-shimmer';
  shimmer.rotation.z = -0.35;
  board.frame.add(shimmer);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, PENCIL_TURN, 0);
  ctx.scene.add(fox.root);
  const eyeshade = buildEyeshade(fox, track);
  fox.gripL.add(buildEraser(track));
  const pencil = buildPencil(ctx.accent, track);
  fox.gripR.add(pencil.group);

  const dust = buildPoints(DUST, 1.8, new Color('#4a4466'), track, false);
  dust.mat.opacity = 0.7;
  ctx.scene.add(dust.points);
  const motes = buildPoints(MOTES, 2.2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const rowSparks = buildPoints(ROW_SPARKS, 4, new Color('#fff4c9'), track, true);
  rowSparks.points.visible = false;
  ctx.scene.add(rowSparks.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const parentQ = new Quaternion();
  const upQ = new Quaternion();
  const target = new Vector3();
  const aim = new Vector3();
  const shoulder = new Vector3();
  const tipWorld = new Vector3();
  const tmp = new Vector3();
  /** Where each dust speck left the point, and when (seconds). */
  const dustFrom = Array.from({ length: DUST }, () => ({ at: -10, x: 0, y: 0, z: 0 }));
  let nextDust = 0;
  let dustClock = 0;
  let x = pencilPlan(0).standX;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let written = 0;
  let rowDoneAt = -10;
  const rowDoneWhere = new Vector3();
  const melt = [0, 0, 0, 0];

  return {
    update(progress, t, dt) {
      const p = Number.isFinite(progress) ? clamp01(progress) : 0;
      const plan = pencilPlan(p);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = pencilFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // Feet: Pip shuffles along with the pencil (no lag, so the point stays on its line).
      const before = x;
      x = plan.standX;
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.min(40, Math.abs(x - before) / dt) : 0;
      fox.root.position.copy(world(x, PENCIL_FLOOR - beats.hop * 7 * beats.cheer, PIP_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: the pencil's point on its mark, angled along the reach from the shoulder.
      fox.armR.getWorldPosition(shoulder);
      if (plan.step === 'stand' || finale) {
        // From the last check point to the pencil stood up by the chest.
        const end = onBoard(FIELD_3D.u + 4 + (LINE_LEN[2] ?? 36), ROW_V[2] ?? 0, 3);
        v3(end, target);
        aim.subVectors(target, shoulder).normalize();
        reachWithTip(fox, 'R', pencil, target, aim);
        const working = snapshot(fox);
        holdAt(fox, 'R', PAW_UP, AIM_UP);
        const up = snapshot(fox);
        mixPose(fox, working, up, plan.stand);
      } else {
        v3(plan.tip, target);
        aim.subVectors(target, shoulder).normalize();
        reachWithTip(fox, 'R', pencil, target, aim);
      }

      // Left paw: the eraser by the chest, turned over in the fingers between rows.
      const fidget = plan.step === 'move' ? Math.sin(t * 9) * 0.6 : 0;
      holdAt(
        fox,
        'L',
        tmp.set(ERASER_REST.x, ERASER_REST.y + Math.sin(t * 1.6) * 0.4, ERASER_REST.z),
        aim.set(fidget, -1, 0.3).normalize(),
      );

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
          // Whatever the arm does, the pencil goes up point first, brandished.
          fox.root.updateMatrixWorld(true);
          const parent = fox.gripR.parent ?? fox.gripR;
          parent.getWorldQuaternion(parentQ).invert();
          upQ.setFromUnitVectors(DOWN, AIM_UP);
          fox.gripR.quaternion.copy(parentQ.multiply(upQ));
        }
      }

      // Pip watches the point; a little head sway in time with the writing.
      fox.root.updateMatrixWorld(true);
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const lx = plan.look.x - x;
        const ly = plan.look.y + 104;
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.25, -ly / 60)),
          Math.max(-0.4, Math.min(0.55, lx / 110)),
          plan.writing ? Math.sin(t * 7) * 0.05 : 0,
        );
      }
      const ticking = plan.row === 3 && plan.writing;
      const perk = finale ? 0.18 : ticking ? 0.14 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The form: writing as far as it has got, field boxes melting as the check passes.
      for (let i = 0; i < ROW_COUNT; i++) {
        const want = flatten
          ? i < 3
            ? fieldChecked(plan.checked, i)
            : plan.checked >= 1
              ? 1
              : 0
          : 0;
        melt[i] = finale && flatten ? 1 : want >= 1 ? Math.min(1, (melt[i] ?? 0) + dt * 2.5) : 0;
        if (!flatten) melt[i] = 0;
      }
      form.draw(plan.done, melt);

      // A shimmer rides along the field being checked when the answers are locked in.
      const shimmerMat = shimmer.material as MeshBasicMaterial;
      if (flatten && plan.step === 'check' && plan.checked > 0) {
        const r = Math.min(2, Math.floor(plan.checked * 3));
        const k = plan.checked * 3 - r;
        shimmer.position.set(FIELD_3D.u + k * FIELD_3D.w, ROW_V[r] ?? 0, 0.5);
        shimmerMat.opacity = Math.sin(clamp01(k) * Math.PI) * 0.8;
      } else {
        shimmerMat.opacity = 0;
      }

      // Graphite dust drifts off the point while it writes, down to the easel's ledge.
      pencil.tip.getWorldPosition(tipWorld);
      dustClock += dt;
      if (plan.writing && dustClock > 0.07) {
        dustClock = 0;
        const d = dustFrom[nextDust];
        if (d) Object.assign(d, { at: t, x: tipWorld.x, y: tipWorld.y, z: tipWorld.z });
        nextDust = (nextDust + 1) % DUST;
      }
      const ledge = -(BOARD_3D.bottom + 1);
      for (let i = 0; i < DUST; i++) {
        const d = dustFrom[i];
        const age = d ? t - d.at : 10;
        if (!d || age > 1.2 || age < 0) {
          dust.set(i, 0, 0, -999);
          continue;
        }
        dust.set(
          i,
          d.x + Math.sin(i * 2.1 + age * 3) * age * 2,
          Math.max(ledge, d.y - age * age * 30),
          d.z + 1 + age * 3,
        );
      }
      dust.done();

      // A small sparkle at the end of each answer as it is finished.
      const count = plan.done.filter((d) => d >= 1).length;
      if (count > written && count <= ROW_COUNT) {
        rowDoneAt = t;
        const q = linePoint(count - 1, 1);
        v3(onBoard(q.u, q.v, 1.5), rowDoneWhere);
      }
      written = count;
      const rs = t - rowDoneAt;
      rowSparks.points.visible = rs >= 0 && rs < 0.6 && !finale;
      if (rowSparks.points.visible) {
        for (let i = 0; i < ROW_SPARKS; i++) {
          const a = (i / ROW_SPARKS) * Math.PI * 2 + hash(i) * 0.4;
          const r = 1.5 + rs * 14;
          rowSparks.set(
            i,
            rowDoneWhere.x + Math.cos(a) * r,
            rowDoneWhere.y + Math.sin(a) * r * 0.8,
            rowDoneWhere.z + 2,
          );
        }
        rowSparks.mat.opacity = 1 - rs / 0.6;
        rowSparks.done();
      }

      // Finale: a glint across the eyeshade's brim, sparkles round the board.
      const glintMat = eyeshade.glint.material as MeshBasicMaterial;
      const g = finale ? span(finaleFor, 0.4, 1.0) : 0;
      glintMat.opacity = g > 0 && g < 1 ? Math.sin(g * Math.PI) * 0.9 : 0;
      const ga = -1 + g * 2;
      eyeshade.glint.position.set(Math.sin(ga) * 14, -2, Math.cos(ga) * 14);
      eyeshade.glint.rotation.y = ga;

      sparks.points.visible = finale && finaleFor > 0.2;
      if (sparks.points.visible) {
        const s = finaleFor - 0.2;
        const c = onBoard(0, BOARD_3D.h / 2, 4);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 20 + Math.min(1, s * 1.6) * (16 + hash(i + 70) * 18);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 12;
          sparks.set(i, c.x + Math.cos(a) * r * 0.8, c.y + Math.sin(a) * r + rise, c.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }

      // Dust drifting in the lamp's light.
      for (let i = 0; i < MOTES; i++) {
        const kk = (t * 0.05 + hash(i)) % 1;
        const a = t * 0.4 + i * 1.7;
        motes.set(
          i,
          BULB.x - 44 + hash(i + 7) * 36 + Math.sin(a) * 4,
          -(BULB.y + 56) + kk * 50,
          BULB.z + 16 + Math.cos(a) * 6,
        );
      }
      motes.mat.opacity = 0.5 + Math.sin(t * 1.3) * 0.15;
      motes.done();
    },
  };
}
