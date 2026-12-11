/*
 * Sign scene in 3D. Pip stands at a little writing desk with a quill in its
 * right paw and a wax-seal stamp in its left. The user's page lies on a
 * writing slope; Pip dips the quill in a glass ink well (the ink ripples and
 * a drop falls back off the nib), then writes a looped signature across the
 * page in step with the real progress, shuffling along as the name grows.
 * Halfway it goes back for a second dip. Fresh ink shines wet for a moment
 * before it dries. A candle at the back of the desk flickers and lights the
 * page, with dust drifting in its glow. The name gets a flourish underneath;
 * then the quill goes back in the well, Pip presses the stamp down to leave
 * a wax seal by the signature (sparkles), and ends in a proud pose with the
 * stamp held up. The numbers live in signPlan.ts.
 */
import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  BoxGeometry,
  type BufferAttribute,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { mixPose, proud, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import { buildTool, type Tool } from '../../../pip3d/tools';
import { buildPoints, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  CANDLE,
  DESK_TOP,
  SEAL_SPOT,
  SHEET_3D,
  SIGN_FLOOR,
  SIGN_HOME,
  SIGN_SCALE as S,
  SIGN_TURN,
  SIGN_Z,
  WELL_3D,
  WELL_MOUTH_Y,
  flourishAt,
  flourishInk,
  onSheet,
  signFinale,
  signPlan,
  signatureAt,
} from './signPlan';
import { crisp } from '../../../pip3d/look';

/** Canvas pixels per scene unit on the sheet's texture. */
const PX = 4;
/** Samples along the name and the flourish when drawing the ink. */
const STEPS = { name: 220, flourish: 60 };
/** How much of the name, at its end, still shines wet. */
const WET = 0.07;
/** Where Pip stands for the finale's press, before walking back home. */
const PRESS_X = 162;
const MOTES = 16;
/** The stamp's handle, model units: long enough to reach the page from the floor. */
const STAMP_LONG = 13;
const SPARKS = 16;
const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const UP = new Vector3(0, 1, 0);
/** The left paw's resting place, holding the stamp by the tummy (body space). */
const STAMP_HOME = new Vector3(-7, 15, 9);
/** The right paw once the quill is in the well (body space). */
const PAW_REST = new Vector3(8, 13, 8);

/** The sheet's own space: x from its middle, y up the slope from the bottom edge, z off the paper. */
const sheetLocal = (x: number, y: number, z = 0, out = new Vector3()) =>
  out.set(x - (SHEET_3D.x + SHEET_3D.w / 2), SHEET_3D.bottom - y, z);

/** A wooden desk with a writing slope on it, running off the right edge. */
function buildDesk(track: Track) {
  const desk = new Group();
  const wood = track(
    new MeshStandardMaterial({ color: '#7a5644', roughness: 0.8, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#5b3d31', roughness: 0.9, flatShading: true }),
  );
  const top = new Mesh(track(new BoxGeometry(170, 5, 60)), wood);
  top.position.set(140 + 85, -(DESK_TOP + 2.5), -14);
  desk.add(top);
  const front = new Mesh(track(new BoxGeometry(166, 30, 54)), dark);
  front.position.set(142 + 83, -(DESK_TOP + 20), -16);
  desk.add(front);
  // A drawer panel with a lighter frame and a pull, so the front reads as a desk.
  const panel = new Mesh(track(new BoxGeometry(70, 16, 1.2)), wood);
  panel.position.set(196, -(DESK_TOP + 15), 11);
  desk.add(panel);
  const trim = new Mesh(track(new BoxGeometry(170, 1.6, 2)), dark);
  trim.position.set(140 + 85, -(DESK_TOP + 5.6), 15.5);
  desk.add(trim);
  const pull = new Mesh(track(new SphereGeometry(1.6, 6, 4)), wood);
  pull.position.set(196, -(DESK_TOP + 15), 12.4);
  desk.add(pull);
  return desk;
}

/** Plain paper with the user's page in the corner, a few lines of text and a signing line. */
function drawPaper(g: CanvasRenderingContext2D, img: HTMLImageElement | null, accent: Color) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = `#${accent.clone().lerp(PAPER, 0.93).getHexString()}`;
  g.fillRect(0, 0, w, h);
  const px = 8 * PX;
  const py = 5 * PX;
  const pw = 20 * PX;
  const ph = 26 * PX;
  g.fillStyle = '#fbf9ff';
  g.fillRect(px - 3, py - 3, pw + 6, ph + 6);
  g.strokeStyle = 'rgba(27,22,51,0.25)';
  g.lineWidth = 2;
  g.strokeRect(px - 3, py - 3, pw + 6, ph + 6);
  if (img && img.naturalWidth) {
    const k = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    g.drawImage(img, px, py, img.naturalWidth * k, img.naturalHeight * k);
    g.restore();
  } else {
    g.fillStyle = `#${accent.clone().lerp(PAPER, 0.6).getHexString()}`;
    for (let l = 0; l < 5; l++) g.fillRect(px + 8, py + 12 + l * 18, l === 4 ? 40 : 64, 7);
  }
  g.fillStyle = 'rgba(27,22,51,0.12)';
  [12, 19, 26].forEach((y, i) => g.fillRect(34 * PX, y * PX, (i === 2 ? 30 : 52) * PX, 2 * PX));
  // The dashed signing line and a little cross where to sign.
  const line = (DESK_TOP - 17 - (SHEET_3D.bottom - SHEET_3D.h)) * PX;
  g.strokeStyle = 'rgba(27,22,51,0.45)';
  g.lineWidth = 3;
  g.setLineDash([8, 8]);
  g.beginPath();
  g.moveTo(6 * PX, line);
  g.lineTo(w - 8 * PX, line);
  g.stroke();
  g.setLineDash([]);
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(5 * PX, line - 7 * PX);
  g.lineTo(9 * PX, line - 3 * PX);
  g.moveTo(9 * PX, line - 7 * PX);
  g.lineTo(5 * PX, line - 3 * PX);
  g.stroke();
}

/** Strokes a path of scene points onto the sheet's canvas. */
function inkPath(
  g: CanvasRenderingContext2D,
  at: (k: number) => { x: number; y: number },
  from: number,
  to: number,
  steps: number,
) {
  const top = SHEET_3D.bottom - SHEET_3D.h;
  const n = Math.max(1, Math.ceil(steps * (to - from)));
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = at(from + ((to - from) * i) / n);
    const x = (p.x - SHEET_3D.x) * PX;
    const y = (p.y - top) * PX;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
}

/**
 * The paper on its slope: a canvas texture redrawn as the ink goes on, so
 * the name and flourish always end exactly under the nib.
 */
function buildSheet(ctx: PilotContext) {
  const { track } = ctx;
  const c = document.createElement('canvas');
  c.width = SHEET_3D.w * PX;
  c.height = SHEET_3D.h * PX;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  const ink = `#${INK.clone().lerp(ctx.accent, 0.45).getHexString()}`;
  const wet = `#${INK.clone().lerp(ctx.accent, 0.8).lerp(PAPER, 0.25).getHexString()}`;
  let img: HTMLImageElement | null = null;
  let drawn = { name: -1, flourish: -1 };

  const paint = (name: number, flourish: number) => {
    if (!g) return;
    drawn = { name, flourish };
    drawPaper(g, img, ctx.accent);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = ink;
    g.lineWidth = 1.7 * PX;
    if (name > 0) inkPath(g, signatureAt, 0, name, STEPS.name);
    g.lineWidth = 1.3 * PX;
    if (flourish > 0) inkPath(g, flourishAt, 0, flourish, STEPS.flourish);
    // The last bit written still shines wet, then dries into the rest.
    if (name > 0 && name < 1) {
      g.strokeStyle = wet;
      g.lineWidth = 1.2 * PX;
      inkPath(g, signatureAt, Math.max(0, name - WET), name, STEPS.name);
    }
    tex.needsUpdate = true;
  };
  const url = ctx.thumbs[0];
  if (url) {
    const im = new Image();
    im.onload = () => {
      img = im;
      paint(drawn.name, drawn.flourish);
    };
    im.src = url;
  }
  paint(0, 0);

  const sheet = new Group();
  sheet.name = 'sign-sheet';
  sheet.position.copy(world(SHEET_3D.x + SHEET_3D.w / 2, SHEET_3D.bottom, SHEET_3D.z));
  sheet.rotation.x = -SHEET_3D.lean;
  const paper = new Mesh(
    track(new PlaneGeometry(SHEET_3D.w, SHEET_3D.h)),
    track(new MeshStandardMaterial({ map: tex, roughness: 0.85 })),
  );
  paper.position.set(0, SHEET_3D.h / 2, 0.3);
  sheet.add(paper);
  // The writing slope under the paper: a wooden board with a lip at the bottom.
  const wood = track(
    new MeshStandardMaterial({ color: '#9a6f50', roughness: 0.8, flatShading: true }),
  );
  const board = new Mesh(track(new BoxGeometry(SHEET_3D.w + 10, SHEET_3D.h + 8, 3)), wood);
  board.position.set(0, SHEET_3D.h / 2 + 1, -1.6);
  sheet.add(board);
  const lip = new Mesh(track(new BoxGeometry(SHEET_3D.w + 10, 2.4, 4)), wood);
  lip.position.set(0, -2.2, 1);
  sheet.add(lip);
  // A wedge holding the slope up from behind.
  const prop = new Mesh(track(new BoxGeometry(SHEET_3D.w, 4, 22)), wood);
  prop.position.set(0, SHEET_3D.h * 0.55, -12);
  prop.rotation.x = -0.9;
  sheet.add(prop);
  return {
    sheet,
    update(name: number, flourish: number) {
      if (Math.abs(name - drawn.name) > 0.002 || Math.abs(flourish - drawn.flourish) > 0.004) {
        paint(name, flourish);
      }
    },
  };
}

/** A glass ink well: clear glass, dark ink with a surface that ripples when the nib goes in. */
function buildWell(ctx: PilotContext) {
  const { track } = ctx;
  const well = new Group();
  well.name = 'ink-well';
  const glass = track(
    new MeshPhysicalMaterial({
      color: '#e9f4ff',
      roughness: 0.05,
      clearcoat: 1,
      transparent: true,
      opacity: 0.32,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  const { r, h } = WELL_3D;
  const body = new Mesh(track(new CylinderGeometry(r * 0.9, r * 1.15, h, 14, 1, true)), glass);
  body.position.y = h / 2;
  well.add(body);
  const base = new Mesh(track(new CylinderGeometry(r * 1.15, r * 1.2, 2, 14)), glass);
  base.position.y = 1;
  well.add(base);
  const rim = new Mesh(track(new TorusGeometry(r * 0.9, 0.7, 5, 16)), glass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h;
  well.add(rim);
  const inkColor = INK.clone().lerp(ctx.accent, 0.3);
  const inkMat = track(
    new MeshStandardMaterial({ color: inkColor, roughness: 0.15, metalness: 0.1 }),
  );
  const level = h * 0.62;
  const ink = new Mesh(track(new CylinderGeometry(r * 0.86, r * 1.08, level - 2, 14)), inkMat);
  ink.position.y = 2 + (level - 2) / 2;
  well.add(ink);
  const surfaceGeo = track(new RingGeometry(0.01, r * 0.86, 16, 5));
  const surface = new Mesh(surfaceGeo, inkMat);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = level;
  well.add(surface);
  // A highlight running down the glass.
  const shine = new Mesh(
    track(new PlaneGeometry(1.2, h * 0.7)),
    track(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })),
  );
  shine.position.set(-r * 0.55, h * 0.55, r * 0.85);
  well.add(shine);
  well.position.copy(world(WELL_3D.x, DESK_TOP, WELL_3D.z));
  const pos = surfaceGeo.attributes.position as BufferAttribute;
  const rest = Float32Array.from(pos.array as Float32Array);
  return {
    well,
    /** Ripples spreading from the middle, `age` seconds after the nib went in. */
    ripple(age: number) {
      const amp = age < 0 ? 0 : 0.7 * Math.exp(-age * 2.4);
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3] ?? 0;
        const y = rest[i * 3 + 1] ?? 0;
        const d = Math.hypot(x, y);
        pos.setZ(i, amp * Math.sin(d * 1.6 - age * 12) * Math.min(1, d / 1.5));
      }
      pos.needsUpdate = true;
    },
  };
}

/** A candle in a little brass dish, with a flame that flickers and a warm light. */
function buildCandle(track: Track) {
  const candle = new Group();
  candle.name = 'candle';
  const wax = track(
    new MeshStandardMaterial({ color: '#f6ecd6', roughness: 0.6, flatShading: true }),
  );
  const brass = track(
    new MeshStandardMaterial({
      color: '#c9a24d',
      roughness: 0.35,
      metalness: 0.6,
      flatShading: true,
    }),
  );
  const dish = new Mesh(track(new CylinderGeometry(CANDLE.r * 2, CANDLE.r * 2.2, 2, 12)), brass);
  dish.position.y = 1;
  candle.add(dish);
  const stick = new Mesh(track(new CylinderGeometry(CANDLE.r, CANDLE.r, CANDLE.h, 10)), wax);
  stick.position.y = 2 + CANDLE.h / 2;
  candle.add(stick);
  // Wax drips down the side.
  [0.4, 2.1, 3.6, 5.0].forEach((a, i) => {
    const drip = new Mesh(track(new SphereGeometry(1.1, 5, 4)), wax);
    drip.scale.set(1, 2 + i * 0.6, 1);
    drip.position.set(Math.cos(a) * CANDLE.r, CANDLE.h - 2 - i * 1.5, Math.sin(a) * CANDLE.r);
    candle.add(drip);
  });
  const wick = new Mesh(
    track(new CylinderGeometry(0.3, 0.3, 2.4, 4)),
    track(new MeshStandardMaterial({ color: '#2a1a2e' })),
  );
  wick.position.y = 2 + CANDLE.h + 1;
  candle.add(wick);
  const flame = new Group();
  flame.position.y = 2 + CANDLE.h + 2;
  const outer = new Mesh(
    track(new ConeGeometry(2, 7, 8)),
    track(
      new MeshBasicMaterial({
        color: '#ffa94d',
        transparent: true,
        opacity: 0.85,
        blending: NormalBlending,
        depthWrite: false,
      }),
    ),
  );
  outer.position.y = 3;
  const inner = new Mesh(
    track(new ConeGeometry(1, 4, 6)),
    track(
      new MeshBasicMaterial({
        color: '#fff4c9',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    ),
  );
  inner.position.y = 2;
  flame.add(outer, inner);
  candle.add(flame);
  candle.position.copy(world(CANDLE.x, DESK_TOP, CANDLE.z));
  return { candle, flame };
}

/**
 * A wax-seal stamp on a tall wooden handle, held near the top like a walking
 * stick: a round knob above the paw, a brass face down at the bottom.
 */
function buildStamp(ctx: PilotContext): Tool {
  const { track } = ctx;
  const group = new Group();
  const wood = track(
    new MeshStandardMaterial({ color: '#6b4636', roughness: 0.7, flatShading: true }),
  );
  const brass = track(
    new MeshStandardMaterial({
      color: '#d4ac52',
      roughness: 0.3,
      metalness: 0.7,
      flatShading: true,
    }),
  );
  const knob = new Mesh(track(new SphereGeometry(2.2, 8, 6)), wood);
  knob.position.y = 3;
  const handle = new Mesh(track(new CylinderGeometry(0.8, 1.1, STAMP_LONG, 6)), wood);
  handle.position.y = 1 - STAMP_LONG / 2;
  const collar = new Mesh(track(new CylinderGeometry(1.6, 1.2, 1.6, 8)), brass);
  collar.position.y = 1 - STAMP_LONG;
  const face = new Mesh(track(new CylinderGeometry(2.8, 3, 1.6, 12)), brass);
  face.position.y = -STAMP_LONG;
  group.add(knob, handle, collar, face);
  const tip = new Object3D();
  tip.position.y = -STAMP_LONG - 0.8;
  group.add(tip);
  return { group, tip };
}

/** The wax seal left on the page: a lumpy disc in the accent colour with a pressed ring and tick. */
function buildSeal(ctx: PilotContext) {
  const { track } = ctx;
  const seal = new Group();
  seal.name = 'wax-seal';
  const wax = track(
    new MeshStandardMaterial({ color: ctx.accent, roughness: 0.4, flatShading: true }),
  );
  const disc = new Mesh(track(new CylinderGeometry(SEAL_SPOT.r, SEAL_SPOT.r * 1.05, 1.4, 11)), wax);
  disc.rotation.x = Math.PI / 2;
  seal.add(disc);
  const pressed = track(
    new MeshStandardMaterial({ color: ctx.accent.clone().lerp(INK, 0.25), roughness: 0.5 }),
  );
  const ring = new Mesh(track(new TorusGeometry(SEAL_SPOT.r * 0.68, 0.35, 4, 16)), pressed);
  ring.position.z = 0.75;
  seal.add(ring);
  const tick = new Mesh(track(new BoxGeometry(4.2, 0.9, 0.5)), pressed);
  tick.position.set(0.9, 0.2, 0.8);
  tick.rotation.z = 0.8;
  const tickShort = new Mesh(track(new BoxGeometry(2, 0.9, 0.5)), pressed);
  tickShort.position.set(-1.4, -0.4, 0.8);
  tickShort.rotation.z = -0.8;
  seal.add(tick, tickShort);
  sheetLocal(SEAL_SPOT.x, SEAL_SPOT.y, 1, seal.position);
  seal.visible = false;
  return seal;
}

/** Builds the sign scene's 3D cast and returns its per-frame update. */
export function signPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  ctx.scene.add(buildDesk(track));
  const paper = buildSheet(ctx);
  ctx.scene.add(paper.sheet);
  const seal = buildSeal(ctx);
  paper.sheet.add(seal);
  const well = buildWell(ctx);
  ctx.scene.add(well.well);
  const { candle, flame } = buildCandle(track);
  ctx.scene.add(candle);
  const warm = new Color('#ffb066');
  const light = new PointLight(warm, 0, 140, 1.6);
  light.position.copy(world(CANDLE.x - 4, DESK_TOP - CANDLE.h - 8, CANDLE.z + 14));
  ctx.scene.add(light);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.armR.name = 'pip-shoulder-R';
  fox.armL.name = 'pip-shoulder-L';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, SIGN_TURN, 0);
  ctx.scene.add(fox.root);

  const quill = buildTool('quill', ctx.accent, track);
  quill.group.scale.setScalar(1.3);
  quill.tip.name = 'quill-nib';
  fox.gripR.add(quill.group);
  const quillRest = {
    pos: quill.group.position.clone(),
    q: quill.group.quaternion.clone(),
    s: quill.group.scale.clone(),
  };
  const stamp = buildStamp(ctx);
  stamp.tip.name = 'stamp-face';
  fox.gripL.add(stamp.group);

  const drop = new Mesh(
    track(new SphereGeometry(0.9, 6, 4)),
    track(new MeshStandardMaterial({ color: INK.clone().lerp(ctx.accent, 0.3), roughness: 0.2 })),
  );
  drop.name = 'ink-drop';
  drop.visible = false;
  ctx.scene.add(drop);

  const motes = buildPoints(MOTES, 2.2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  // The sheet's normal (out of the paper) in the world, for pressing the stamp square on.
  const normal = new Vector3(0, Math.sin(SHEET_3D.lean), Math.cos(SHEET_3D.lean));
  const target = new Vector3();
  const aim = new Vector3();
  const tmp = new Vector3();
  const sheetPt = new Vector3();
  const mouth = world(WELL_3D.x, WELL_MOUTH_Y + 3, WELL_3D.z);
  let x = SIGN_HOME;
  let walked = 0;
  let wasIn = false;
  let dippedAt = -10;
  let dropFrom: Vector3 | null = null;
  let dropAt = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let parked = false;

  /** The nib's target in the world: on the paper (sheet space) or down in the well. */
  const nibWorld = (nx: number, ny: number, lift: number, out: Vector3) => {
    const s = onSheet(nx, ny, lift + 0.5);
    sheetPt.set(s.x, s.y, s.z);
    const k = Math.min(1, Math.max(0, (nx - WELL_3D.x) / (SHEET_3D.x + 12 - WELL_3D.x)));
    const e = k * k * (3 - 2 * k);
    return out.set(nx, -ny, WELL_3D.z + lift).lerp(sheetPt, e);
  };

  /** Lets go of the quill, standing in the well with its nib in the ink. */
  const park = () => {
    if (parked) return;
    parked = true;
    ctx.scene.attach(quill.group);
    quill.group.updateMatrixWorld(true);
    quill.group.position.add(tmp.copy(mouth).sub(quill.tip.getWorldPosition(new Vector3())));
  };

  const unpark = () => {
    if (!parked) return;
    parked = false;
    fox.gripR.add(quill.group);
    quill.group.position.copy(quillRest.pos);
    quill.group.quaternion.copy(quillRest.q);
    quill.group.scale.copy(quillRest.s);
  };

  return {
    update(progress, t, dt) {
      const plan = signPlan(progress);
      const finale = plan.act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = signFinale(Math.max(0, finaleFor));
      if (!finale) {
        from = null;
        unpark();
      }

      // Shuffle along the floor in front of the desk.
      const goal = finale ? (beats.proud > 0 ? SIGN_HOME : PRESS_X) : plan.standX;
      const before = x;
      x = follow(x, goal, finale ? 5 : 10, dt);
      // Never so far behind that the nib is out of reach.
      if (!finale) x = Math.min(goal + 3, Math.max(goal - 3, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, SIGN_FLOOR - beats.hop * 6, SIGN_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);

      if (finale && !from) from = snapshot(fox);

      // Right paw: the quill's nib on its target, held like a pen (feather back toward Pip).
      if (!finale || beats.park < 1) {
        if (finale) {
          const end = flourishAt(1);
          nibWorld(end.x, end.y, 3, tmp);
          target.lerpVectors(tmp, mouth, beats.park);
          target.y += Math.sin(beats.park * Math.PI) * 12;
        } else {
          nibWorld(plan.nib.x, plan.nib.y, plan.lift, target);
        }
        const writing = plan.act === 'write' || plan.act === 'flourish';
        const k = Math.min(1, Math.max(0, (plan.nib.x - WELL_3D.x) / 30));
        // Nib into the paper, feather tipped toward the viewer, so it never crosses Pip's face.
        aim.set(0.1 + 0.18 * k, -0.75 + 0.15 * k, -0.45 - 0.3 * k);
        if (writing) aim.x += Math.sin(t * 9) * 0.05;
        if (finale) aim.set(0.1, -0.85, -0.4);
        reachWithTip(fox, 'R', quill, target, aim);
        if (finale && beats.park >= 1 - 1e-6) park();
      } else {
        park();
        holdAt(fox, 'R', PAW_REST, UP);
      }

      // Left paw: the stamp by the tummy, then pressed onto the page in the finale.
      if (finale) {
        const s = onSheet(SEAL_SPOT.x, SEAL_SPOT.y, 1.6 + (1 - beats.press) * 14 + beats.raise * 8);
        target.set(s.x, s.y, s.z);
        aim
          .copy(normal)
          .negate()
          .add(tmp.set(0.2, -0.6, 0))
          .normalize();
        reachWithTip(fox, 'L', stamp, target, aim);
      } else {
        holdAt(fox, 'L', STAMP_HOME, tmp.set(0, -1, 0.2));
      }

      if (finale && from) {
        // Ease out of the last writing pose, then into the proud pose with the stamp up.
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.proud > 0) {
          const now = snapshot(fox);
          proud(fox, 'L');
          mixPose(fox, now, snapshot(fox), beats.proud);
        }
      }

      // Pip watches the nib, then the seal, then looks up pleased.
      fox.root.updateMatrixWorld(true);
      const look = finale
        ? beats.proud > 0
          ? null
          : { x: SEAL_SPOT.x, y: SEAL_SPOT.y }
        : plan.nib;
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.2, -(look.y - 90) / 120)),
          Math.max(-0.4, Math.min(0.5, (look.x - x) / 140)),
          0,
        );
      } else fox.head.rotation.set(-0.08, 0.1, Math.sin(t * 6) * 0.08);
      const perk = finale ? 0.18 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The ink: drawn exactly as far as the work has got.
      paper.update(plan.name, flourishInk(progress));

      // The well: ripples when the nib goes in, and a drop falls back off it on the way out.
      if (plan.inWell && !wasIn) dippedAt = t;
      if (!plan.inWell && wasIn) {
        dropFrom = quill.tip.getWorldPosition(new Vector3());
        dropAt = t;
      }
      wasIn = plan.inWell;
      if (finale && parked && dippedAt < t - 5) dippedAt = t;
      well.ripple(t - dippedAt);
      if (dropFrom) {
        const k = (t - dropAt) / 0.4;
        drop.visible = k < 1;
        if (k < 1) {
          drop.position.lerpVectors(dropFrom, mouth, k * k);
          drop.scale.set(1, 1 + k * 0.6, 1);
        } else dropFrom = null;
      }

      // The candle: a flickering, swaying flame and a warm light on the page; dust in its glow.
      const flicker = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29.3) * 0.05;
      flame.scale.set(1, flicker * (finale && beats.sealed ? 1.15 : 1), 1);
      flame.rotation.z = Math.sin(t * 2.3) * 0.08 + Math.sin(t * 7.1) * 0.03;
      light.intensity = flicker * 1100;
      for (let i = 0; i < MOTES; i++) {
        const k = (t * 0.06 + hash(i)) % 1;
        const a = t * 0.4 + i * 1.7;
        motes.set(
          i,
          CANDLE.x - 30 + hash(i + 7) * 44 + Math.sin(a) * 4,
          -(DESK_TOP - 6) + k * 60,
          CANDLE.z + 16 + Math.cos(a) * 6,
        );
      }
      motes.mat.opacity = 0.55 + Math.sin(t * 1.3) * 0.15;
      motes.done();

      // The wax seal appears as the stamp comes down, squashes out, and sparkles.
      seal.visible = finale && beats.sealed;
      const sq = beats.squash;
      const grow = sq < 1 ? 0.6 + sq * 0.7 - Math.max(0, sq - 0.7) * 1 : 1;
      seal.scale.set(grow, grow, 1);
      sparks.points.visible = finale && beats.sealed;
      if (sparks.points.visible) {
        const age = finaleFor - 0.9;
        const s = onSheet(SEAL_SPOT.x, SEAL_SPOT.y, 4);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 6 + Math.min(1, age * 1.6) * (10 + hash(i + 70) * 12);
          const rise = ((age * 0.5 + hash(i + 90)) % 1) * 8;
          sparks.set(i, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.7 + rise, s.z + 4);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.5);
        sparks.done();
      }
    },
  };
}
