/*
 * Edit details scene in 3D. Pip works at a low office desk with a pencil
 * tucked behind its ear and a mug of tea steaming in its left paw. On the
 * right a manila folder stands in a wooden file holder (two more folders
 * behind it, their coloured tabs peeking up), the user's first page
 * sticking out of the top. In front of Pip a clipboard holds a sheet of
 * fresh labels, a marker stands felt down in a pencil cup, a wire bin waits
 * at the far end and a desk lamp lights the folder with dust drifting in its
 * glow.
 *
 * Peel: Pip pinches the old label's near corner on the folder's tab and
 * peels it back until it lets go, crumples it (the label folds in on itself
 * as the ball grows), winds up and lobs it across the desk into the bin,
 * where it bounces off the scraps and the bin wobbles. Write: Pip pulls the
 * marker out of the cup and writes the new title on the fresh label letter
 * by letter in step with the work, shuffling along as the words grow; fresh
 * ink shines wet, then dries. A wipe gets a tick instead. The marker goes
 * back in the cup. Stick: Pip peels the label off the sheet (it curls up as
 * it comes away), carries it over, presses it onto the tab and smooths it
 * flat. Finale: two pats on the tab, a glint runs across the label, the
 * folder hops and sparkles, and Pip cheers. The numbers live in
 * folderPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld, reachWithTip } from '../../../pip3d/reach';
import { buildTool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash, pageTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BIN_3D,
  BIN_LAND,
  CLIP,
  CLIP_LABEL_V,
  CUP,
  CUP_GRIP,
  CUP_TIP,
  DESK,
  DETAILS_FLOOR,
  DETAILS_SCALE as S,
  DETAILS_TURN,
  DETAILS_Z,
  FOLDER_3D,
  LABEL_3D,
  MARKER_SIZE,
  PEEL,
  PEEL_ANGLE,
  PEEL_END,
  PRESS_X,
  TAB_3D,
  folderFinale,
  folderPlan,
  onLean,
  labelText,
  shownText,
  type Lean,
  type Pt3,
} from './folderPlan';

/** Canvas pixels across a label. */
const LABEL_PX = 264;
/** How long fresh ink stays shiny, in seconds. */
const WET_FOR = 0.8;
const MOTES = 14;
const STEAM = 10;
const SPARKS = 16;
const PAPER = new Color('#fbf9ff');
const INK = '#1b1633';
const MANILA = new Color('#f2d398');
const MANILA_BACK = new Color('#e4bd76');
const DOWN = new Vector3(0, -1, 0);
/** The lamp at the back right, and its bulb (shade turned toward the folder). */
const LAMP = { x: 262, z: -30 };
const BULB = { x: 246, y: 98, z: -20 };
/** Where the left paw holds the mug, by the chest (body space). */
const MUG_REST = new Vector3(-7, 15, 9);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const v3 = (p: Pt3, out = new Vector3()) => out.set(p.x, p.y, p.z);
const onLeanV = (l: Lean, u: number, v: number, off: number) => v3(onLean(l, u, v, off));

/** A group placed and tipped like a leaning thing: x across, y up its face, z out of it. */
function leanFrame(l: Lean) {
  const g = new Group();
  g.position.copy(world(l.x, l.bottom, l.z));
  g.rotation.x = -l.lean;
  return g;
}

/** The desk: a wooden top running off the right edge, a front with two drawers. */
function buildDesk(track: Track) {
  const desk = new Group();
  desk.name = 'details-desk';
  const wood = track(
    new MeshStandardMaterial({ color: '#7a6394', roughness: 0.8, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#4b3d63', roughness: 0.9, flatShading: true }),
  );
  const w = DESK.x1 - DESK.x0;
  const d = DESK.front - DESK.back;
  const mid = (DESK.x0 + DESK.x1) / 2;
  const top = new Mesh(track(new BoxGeometry(w, 4, d)), wood);
  top.position.set(mid, -(DESK.top + 2), (DESK.front + DESK.back) / 2);
  const front = new Mesh(track(new BoxGeometry(w - 6, 26, d - 6)), dark);
  front.position.set(mid + 3, -(DESK.top + 17), (DESK.front + DESK.back) / 2 - 2);
  desk.add(top, front);
  [150, 218, 286].forEach((x) => {
    const drawer = new Mesh(track(new BoxGeometry(56, 14, 1.2)), wood);
    drawer.position.set(x, -(DESK.top + 13), DESK.front - 4.4);
    const pull = new Mesh(track(new BoxGeometry(10, 1.8, 1.6)), dark);
    pull.position.set(x, -(DESK.top + 13), DESK.front - 3.4);
    desk.add(drawer, pull);
  });
  return desk;
}

/** A label face drawn on a canvas: the words, a tick, or an old label's grey scribble. */
function labelCanvas(track: Track) {
  const h = Math.round((LABEL_PX * LABEL_3D.h) / LABEL_3D.w);
  return { ...canvasTexture(track, LABEL_PX, h, () => {}), w: LABEL_PX, h };
}

/** A plane for a label, its left edge on its origin when `fromRight` is false, else its right edge. */
function labelMesh(track: Track, map: MeshBasicMaterial['map'], fromRight: boolean) {
  const geo = track(new PlaneGeometry(LABEL_3D.w, LABEL_3D.h));
  geo.translate(fromRight ? -LABEL_3D.w / 2 : 0, 0, 0);
  const mat = track(
    new MeshStandardMaterial({
      map,
      roughness: 0.55,
      side: DoubleSide,
      emissive: new Color('#ffffff'),
      emissiveIntensity: 0,
    }),
  );
  return { mesh: new Mesh(geo, mat), mat };
}

/**
 * The folder in its holder: back panel with the tab, the user's page sticking
 * out of the top, the front panel, and two older folders behind with their
 * own coloured tabs. Returns the frame (the folder's own space) and the
 * front panel, which hops in the finale.
 */
function buildFolder(ctx: PilotContext) {
  const { track } = ctx;
  const { w, h } = FOLDER_3D;
  const frame = leanFrame(FOLDER_3D);
  frame.name = 'details-folder';
  const mat = (c: Color) =>
    track(new MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
  const back = mat(MANILA_BACK);
  const front = mat(MANILA);

  // Two older folders behind, a little taller, tabs in other colours.
  [
    { z: -5, lift: -4, u: 14, color: new Color('#4cc9f0') },
    { z: -2.8, lift: -2, u: 2, color: new Color('#3ddc97') },
  ].forEach(({ z, lift, u, color }) => {
    const panel = new Mesh(
      track(new BoxGeometry(w, h + lift, 0.5)),
      mat(MANILA_BACK.clone().lerp(new Color('#9a7a5c'), 0.25)),
    );
    panel.position.set(0, (h + lift) / 2, z);
    const tab = new Mesh(
      track(new BoxGeometry(18, TAB_3D.h, 0.5)),
      mat(color.clone().lerp(PAPER, 0.2)),
    );
    tab.position.set(u, h + lift + TAB_3D.h / 2 - 1, z);
    frame.add(panel, tab);
  });

  const panel = new Mesh(track(new BoxGeometry(w, h, 0.6)), back);
  panel.position.set(0, h / 2, -0.6);
  const tab = new Mesh(track(new BoxGeometry(TAB_3D.w, TAB_3D.h + 2, 0.6)), back);
  tab.position.set(TAB_3D.u, h + TAB_3D.h / 2 - 1, -0.6);
  // The label's spot: a faint glue mark left once the old one is off.
  const glue = new Mesh(
    track(new PlaneGeometry(LABEL_3D.w, LABEL_3D.h)),
    track(
      new MeshBasicMaterial({ color: '#d9ab5c', transparent: true, opacity: 0, depthWrite: false }),
    ),
  );
  glue.position.set(TAB_3D.u, h + TAB_3D.h / 2, -0.25);
  const page = new Mesh(
    track(new PlaneGeometry(30, 40)),
    track(
      new MeshStandardMaterial({
        map: pageTexture(ctx.thumbs[0], track, ctx.accent),
        roughness: 0.8,
      }),
    ),
  );
  page.position.set(12, h - 3, -0.2);
  page.rotation.z = -0.06;
  page.name = 'details-page';
  const lid = new Group();
  lid.name = 'folder-front';
  const face = new Mesh(track(new BoxGeometry(w, h - 4, 0.6)), front);
  face.position.set(0, (h - 4) / 2, 0.6);
  // A couple of faint pencil lines on the front, as in the flat drawing.
  const lines = mat(new Color('#d4b071'));
  [
    [-8, 14, 22],
    [-12, 9, 14],
  ].forEach(([x = 0, y = 0, len = 10]) => {
    const line = new Mesh(track(new BoxGeometry(len, 0.9, 0.2)), lines);
    line.position.set(x, y, 1);
    lid.add(line);
  });
  lid.add(face);
  lid.rotation.x = 0.05;
  frame.add(panel, tab, glue, page, lid);

  // The holder: a low front lip on a base.
  const wood = track(
    new MeshStandardMaterial({ color: '#9a7a5c', roughness: 0.8, flatShading: true }),
  );
  const holder = new Group();
  holder.name = 'file-holder';
  const base = new Mesh(track(new BoxGeometry(w + 8, 2, 20)), wood);
  base.position.copy(world(FOLDER_3D.x, DESK.top - 1, FOLDER_3D.z - 6));
  const lip = new Mesh(track(new BoxGeometry(w + 8, 7, 1.6)), wood);
  lip.position.copy(world(FOLDER_3D.x, DESK.top - 4.5, FOLDER_3D.z + 3));
  holder.add(base, lip);
  return { frame, lid, glue, holder };
}

/** The clipboard: a board leaning back, a steel clip at the top and a sheet of labels on it. */
function buildClipboard(track: Track) {
  const frame = leanFrame(CLIP);
  frame.name = 'clipboard';
  const board = new Mesh(
    track(new BoxGeometry(CLIP.w, CLIP.h, 1.2)),
    track(new MeshStandardMaterial({ color: '#b08a62', roughness: 0.75, flatShading: true })),
  );
  board.position.set(0, CLIP.h / 2, -0.6);
  // The sheet of labels: waxy backing with the outlines of the labels already used.
  const { tex } = canvasTexture(track, 128, 96, (g) => {
    g.fillStyle = '#f6f1e4';
    g.fillRect(0, 0, 128, 96);
    g.strokeStyle = 'rgba(120,100,80,0.35)';
    g.lineWidth = 2;
    for (let r = 0; r < 3; r++) g.strokeRect(14, 10 + r * 28, 100, 22);
  });
  const sheet = new Mesh(
    track(new PlaneGeometry(CLIP.w - 4, CLIP.h - 6)),
    track(new MeshStandardMaterial({ map: tex, roughness: 0.5 })),
  );
  sheet.position.set(0, (CLIP.h - 6) / 2 + 1, 0.05);
  const steel = track(
    new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.3, metalness: 0.6 }),
  );
  const clip = new Mesh(track(new BoxGeometry(12, 3, 2)), steel);
  clip.position.set(0, CLIP.h - 2, 0.8);
  const ring = new Mesh(track(new TorusGeometry(2, 0.4, 5, 10)), steel);
  ring.position.set(0, CLIP.h + 0.6, 0.6);
  frame.add(board, sheet, clip, ring);
  return frame;
}

/** The pencil cup: a mug in the accent with two pencils and a ruler beside the marker. */
function buildCup(ctx: PilotContext) {
  const { track } = ctx;
  const cup = new Group();
  cup.name = 'pencil-cup';
  cup.position.copy(world(CUP.x, DESK.top, CUP.z));
  const body = new Mesh(
    track(new CylinderGeometry(CUP.r, CUP.r * 0.9, CUP.h, 10, 1, true)),
    track(
      new MeshStandardMaterial({
        color: ctx.accent,
        roughness: 0.5,
        side: DoubleSide,
        flatShading: true,
      }),
    ),
  );
  body.position.y = CUP.h / 2;
  const floor = new Mesh(
    track(new CylinderGeometry(CUP.r * 0.9, CUP.r * 0.9, 0.6, 10)),
    track(new MeshStandardMaterial({ color: '#2a2440' })),
  );
  floor.position.y = 0.3;
  cup.add(body, floor);
  const wood = track(
    new MeshStandardMaterial({ color: '#ffc857', roughness: 0.6, flatShading: true }),
  );
  [
    [-1.8, 0.2, -0.18],
    [1.6, -1, 0.22],
  ].forEach(([x = 0, z = 0, tilt = 0]) => {
    const pencil = new Mesh(track(new CylinderGeometry(0.6, 0.6, 15, 6)), wood);
    pencil.position.set(x, 8, z);
    pencil.rotation.z = tilt;
    cup.add(pencil);
  });
  const ruler = new Mesh(
    track(new BoxGeometry(2.2, 16, 0.4)),
    track(new MeshStandardMaterial({ color: '#c7f0dc', roughness: 0.4 })),
  );
  ruler.position.set(0.4, 8.5, -1.8);
  ruler.rotation.z = 0.1;
  cup.add(ruler);
  return cup;
}

/** The wire bin: open mesh walls, steel rims and a few old scraps in the bottom. */
function buildBin(track: Track) {
  const bin = new Group();
  bin.name = 'wire-bin';
  const steel = track(
    new MeshStandardMaterial({ color: '#c7c2dc', roughness: 0.3, metalness: 0.6 }),
  );
  const walls = new Mesh(
    track(new CylinderGeometry(BIN_3D.r, BIN_3D.r * 0.8, BIN_3D.h, 14, 3, true)),
    track(
      new MeshStandardMaterial({
        color: '#c7c2dc',
        roughness: 0.3,
        metalness: 0.6,
        wireframe: true,
      }),
    ),
  );
  walls.position.y = BIN_3D.h / 2;
  const rim = new Mesh(track(new TorusGeometry(BIN_3D.r, 0.5, 5, 18)), steel);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = BIN_3D.h;
  const foot = new Mesh(track(new TorusGeometry(BIN_3D.r * 0.8, 0.4, 5, 16)), steel);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 0.4;
  bin.add(walls, rim, foot);
  const scrap = track(
    new MeshStandardMaterial({ color: '#efe6d2', roughness: 0.9, flatShading: true }),
  );
  [
    [-2.5, 2.4, 1, 2.6],
    [2.6, 2.2, -1.5, 2.3],
    [0.3, 3.6, 2, 2],
  ].forEach(([x = 0, y = 0, z = 0, r = 2]) => {
    const ball = new Mesh(track(new IcosahedronGeometry(r, 0)), scrap);
    ball.position.set(x, y, z);
    ball.rotation.set(x, y, z);
    bin.add(ball);
  });
  bin.position.copy(world(BIN_3D.x, DESK.top, BIN_3D.z));
  return bin;
}

/** A desk lamp at the back right, its shade turned toward the folder, with a soft cone of light. */
function buildLamp(track: Track) {
  const lamp = new Group();
  lamp.name = 'details-lamp';
  const metal = track(
    new MeshStandardMaterial({
      color: '#4cc9f0',
      roughness: 0.4,
      metalness: 0.3,
      flatShading: true,
    }),
  );
  const base = new Mesh(track(new CylinderGeometry(6.5, 7.5, 2.4, 12)), metal);
  base.position.copy(world(LAMP.x, DESK.top - 1.2, LAMP.z));
  const pole = new Mesh(track(new CylinderGeometry(0.9, 0.9, 46, 6)), metal);
  pole.position.copy(world(LAMP.x, DESK.top - 24, LAMP.z));
  const arm = new Mesh(track(new CylinderGeometry(0.8, 0.8, 20, 6)), metal);
  arm.position.copy(world(LAMP.x - 8, DESK.top - 50, LAMP.z + 5));
  arm.rotation.set(0.4, 0, 1.1);
  const shade = new Mesh(
    track(new ConeGeometry(7, 9, 12, 1, true)),
    track(new MeshStandardMaterial({ color: '#4cc9f0', roughness: 0.5, side: DoubleSide })),
  );
  shade.position.copy(world(BULB.x + 3, BULB.y - 4, BULB.z));
  shade.rotation.set(0.35, 0, 0.6);
  const bulb = new Mesh(
    track(new SphereGeometry(2.4, 8, 6)),
    track(new MeshBasicMaterial({ color: '#fff4c9' })),
  );
  bulb.position.copy(world(BULB.x, BULB.y, BULB.z));
  const glow = new Mesh(
    track(new ConeGeometry(24, 54, 16, 1, true)),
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
  glow.position.copy(world(BULB.x - 12, BULB.y + 22, BULB.z + 8));
  glow.rotation.set(0.25, 0, 0.45);
  lamp.add(base, pole, arm, shade, bulb, glow);
  return lamp;
}

/** A yellow pencil tucked behind Pip's right ear. */
function buildEarPencil(fox: Fox, track: Track) {
  const pencil = new Group();
  pencil.name = 'ear-pencil';
  const wood = new Mesh(
    track(new CylinderGeometry(0.75, 0.75, 13, 6)),
    track(new MeshStandardMaterial({ color: '#ffc857', roughness: 0.6, flatShading: true })),
  );
  const eraser = new Mesh(
    track(new CylinderGeometry(0.8, 0.8, 1.8, 6)),
    track(new MeshStandardMaterial({ color: '#ff6b8b', roughness: 0.7 })),
  );
  eraser.position.y = 7.4;
  const point = new Mesh(
    track(new ConeGeometry(0.75, 2.4, 6)),
    track(new MeshStandardMaterial({ color: '#f2d398', roughness: 0.8, flatShading: true })),
  );
  point.position.y = -7.7;
  point.rotation.x = Math.PI;
  pencil.add(wood, eraser, point);
  pencil.position.set(8.5, 19, 3);
  pencil.rotation.set(0.2, 0, 1.25);
  fox.head.add(pencil);
  return pencil;
}

/** A mug of tea in the accent, held in the left paw by its handle. */
function buildMug(ctx: PilotContext) {
  const { track } = ctx;
  const mug = new Group();
  mug.name = 'tea-mug';
  const body = new Mesh(
    track(new CylinderGeometry(2.6, 2.4, 5, 12, 1, true)),
    track(
      new MeshStandardMaterial({
        color: ctx.accent.clone().lerp(PAPER, 0.35),
        roughness: 0.45,
        side: DoubleSide,
      }),
    ),
  );
  const tea = new Mesh(
    track(new CylinderGeometry(2.4, 2.4, 0.3, 12)),
    track(new MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.2 })),
  );
  tea.position.y = 1.8;
  const handle = new Mesh(
    track(new TorusGeometry(1.4, 0.45, 5, 10, Math.PI)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5 })),
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.x = -2.6;
  mug.add(body, tea, handle);
  // Held by the handle, so the cup sits just past the paw.
  mug.position.set(3.8, 0, 0);
  return { mug, top: tea };
}

/** Builds the Edit details scene's 3D cast and returns its per-frame update. */
export function folderPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const text = labelText(ctx.label);
  const wiped = Boolean(ctx.wiped);

  ctx.scene.add(buildDesk(track));
  const folder = buildFolder(ctx);
  ctx.scene.add(folder.frame, folder.holder);
  const clip = buildClipboard(track);
  ctx.scene.add(clip);
  ctx.scene.add(buildCup(ctx));
  const bin = buildBin(track);
  ctx.scene.add(bin);
  ctx.scene.add(buildLamp(track));
  const warm = new Color('#ffcf8a');
  const light = new PointLight(warm, 800, 150, 1.6);
  light.position.copy(world(BULB.x - 8, BULB.y + 10, BULB.z + 12));
  ctx.scene.add(light);

  // The old label: hinged at its right edge on the tab, grey scribble on it.
  const oldFace = labelCanvas(track);
  if (oldFace.g) {
    const g = oldFace.g;
    g.fillStyle = '#fbf2dc';
    g.fillRect(0, 0, oldFace.w, oldFace.h);
    g.strokeStyle = '#9b8f80';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(28, oldFace.h / 2);
    for (let x = 28; x <= oldFace.w - 40; x += 6) {
      g.lineTo(x, oldFace.h / 2 + Math.sin(x * 0.09) * 9);
    }
    g.stroke();
    oldFace.tex.needsUpdate = true;
  }
  const oldHinge = new Group();
  oldHinge.position.set(TAB_3D.u + LABEL_3D.w / 2, FOLDER_3D.h + TAB_3D.h / 2, -0.15);
  folder.frame.add(oldHinge);
  const old = labelMesh(track, oldFace.tex, true);
  old.mesh.name = 'old-label';
  oldHinge.add(old.mesh);
  const ballMat = track(
    new MeshStandardMaterial({ color: '#fbf2dc', roughness: 0.9, flatShading: true }),
  );
  const ball = new Mesh(track(new IcosahedronGeometry(3, 0)), ballMat);
  ball.name = 'crumpled-label';
  ball.visible = false;
  ctx.scene.add(ball);

  // The fresh label: its face redrawn as the title is written.
  const newFace = labelCanvas(track);
  const fresh = labelMesh(track, newFace.tex, false);
  fresh.mesh.name = 'new-label';
  ctx.scene.add(fresh.mesh);
  let drawnShown = '';
  let drawnTick = -1;
  const drawFace = (shown: string, tick: number) => {
    const g = newFace.g;
    if (!g || (shown === drawnShown && tick === drawnTick)) return;
    drawnShown = shown;
    drawnTick = tick;
    const { w, h } = newFace;
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(59,51,88,0.35)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
    if (shown) {
      let size = text.length > 12 ? 34 : 44;
      g.font = `800 ${size}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      while (g.measureText(text).width > w - 28 && size > 14) {
        size -= 2;
        g.font = `800 ${size}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      }
      // Start where the whole title would start, so letters appear in place.
      const left = (w - g.measureText(text).width) / 2;
      g.fillStyle = INK;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(shown, left, h / 2 + 2);
    }
    if (tick > 0) {
      g.strokeStyle = `#${ctx.accent.getHexString()}`;
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const a = { x: w / 2 - 34, y: h / 2 };
      const b = { x: w / 2 - 8, y: h / 2 + 16 };
      const c = { x: w / 2 + 42, y: h / 2 - 22 };
      g.beginPath();
      g.moveTo(a.x, a.y);
      const k1 = Math.min(1, tick / 0.35);
      g.lineTo(a.x + (b.x - a.x) * k1, a.y + (b.y - a.y) * k1);
      if (tick > 0.35) {
        const k2 = (tick - 0.35) / 0.65;
        g.lineTo(b.x + (c.x - b.x) * k2, b.y + (c.y - b.y) * k2);
      }
      g.stroke();
    }
    newFace.tex.needsUpdate = true;
  };
  drawFace('', 0);

  // A glint that runs across the stuck label in the finale.
  const glint = new Mesh(
    track(new PlaneGeometry(2.4, LABEL_3D.h + 1)),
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
  glint.rotation.z = -0.4;
  folder.frame.add(glint);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, DETAILS_TURN, 0);
  ctx.scene.add(fox.root);
  buildEarPencil(fox, track);
  const mug = buildMug(ctx);
  fox.gripL.add(mug.mug);

  const marker = buildTool('marker', ctx.accent, track);
  marker.group.scale.setScalar(MARKER_SIZE);
  marker.tip.name = 'marker-tip';
  const markerRest = {
    pos: marker.group.position.clone(),
    q: marker.group.quaternion.clone(),
    s: marker.group.scale.clone(),
  };
  let inCup = true;
  /** Stands the marker felt down in the cup. */
  const toCup = () => {
    if (!inCup) {
      inCup = true;
      ctx.scene.attach(marker.group);
    }
    marker.group.quaternion.identity();
    marker.group.scale.setScalar(MARKER_SIZE * S);
    marker.group.position.set(CUP_TIP.x, CUP_TIP.y + 12.9 * MARKER_SIZE * S, CUP_TIP.z);
  };
  const toPaw = () => {
    if (!inCup) return;
    inCup = false;
    fox.gripR.add(marker.group);
    marker.group.position.copy(markerRest.pos);
    marker.group.quaternion.copy(markerRest.q);
    marker.group.scale.copy(markerRest.s);
  };
  toCup();

  const steam = buildPoints(STEAM, 2.6, new Color('#d9d2f0'), track, true);
  steam.mat.blending = NormalBlending;
  ctx.scene.add(steam.points);
  const motes = buildPoints(MOTES, 2.2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const frameQ = new Quaternion();
  const clipQ = new Quaternion();
  const curl = new Quaternion();
  const X = new Vector3(1, 0, 0);
  const target = new Vector3();
  const aim = new Vector3();
  const shoulder = new Vector3();
  const paw = new Vector3();
  const tmp = new Vector3();
  const tipWorld = new Vector3();
  let x = PRESS_X;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let landedAt = -10;
  let wasInBin = true;
  let lastShown = '';
  let wetUntil = -1;

  return {
    update(progress, t, dt) {
      const p = Number.isFinite(progress) ? clamp01(progress) : 0;
      const plan = folderPlan(p, wiped, t);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = folderFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // Shuffle along in front of the desk.
      const before = x;
      x = follow(x, plan.standX, 8, dt);
      x = Math.min(plan.standX + 5, Math.max(plan.standX - 5, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, DETAILS_FLOOR - beats.hop * 7 * beats.cheer, DETAILS_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: the marker's felt on its mark, or the empty paw on its target.
      if (plan.marker === 'paw') toPaw();
      else toCup();
      v3(plan.paw, target);
      if (plan.marker === 'paw' && plan.tip) {
        fox.armR.getWorldPosition(shoulder);
        aim.subVectors(target, shoulder).normalize();
        // Keep the marker upright-ish, the felt toward the label.
        aim.y = Math.min(aim.y, -0.45);
        aim.normalize();
        reachWithTip(fox, 'R', marker, target, aim);
      } else {
        if (finale) {
          // Two pats on the tab, then the paw drops back for the cheer.
          const tap = Math.abs(Math.sin(beats.pat * Math.PI * 2));
          v3(plan.paw, target);
          target.z += tap * 4;
        }
        if (plan.marker === 'cup' && plan.tip) v3(CUP_GRIP, target);
        holdAt(
          fox,
          'R',
          fox.body.worldToLocal(target.clone()),
          plan.marker === 'paw' ? DOWN : tmp.set(0.2, -1, 0.6),
        );
      }

      // Left paw: the mug by the chest, lifted for a sip while Pip waits on the press.
      const sip = plan.step === 'carry' ? Math.sin(span(p, 0.84, 0.9) * Math.PI) : 0;
      holdAt(fox, 'L', tmp.set(MUG_REST.x, MUG_REST.y + sip * 3, MUG_REST.z + sip * 1.5), DOWN);

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }

      // Pip watches what it is working on.
      fox.root.updateMatrixWorld(true);
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const lx = plan.look.x - x;
        const ly = plan.look.y + 104;
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.25, -ly / 60)),
          Math.max(-0.4, Math.min(0.55, lx / 110)),
          plan.inking ? Math.sin(t * 3) * 0.06 : 0,
        );
      }
      const perk = finale ? 0.18 : plan.step === 'toss' ? 0.12 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The old label: peels about its right edge, crumples into a ball, flies to the bin.
      fox.root.updateMatrixWorld(true);
      pawWorld(fox, 'R', paw);
      const k0 = p < PEEL_END ? p / PEEL_END : 1;
      const crumpleK = span(k0, PEEL.peel, PEEL.crumple);
      const onTab = plan.old === 'tab' || plan.old === 'peeling';
      const crumpling = plan.old === 'crumpled' && crumpleK < 1;
      old.mesh.visible = onTab || (crumpling && crumpleK < 0.6);
      oldHinge.rotation.y = plan.peel * PEEL_ANGLE;
      // Curl a little more toward the free end while it peels; shrink as it crumples.
      old.mesh.scale.set(1 - crumpleK * 0.8, 1 - crumpleK * 0.6, 1);
      (folder.glue.material as MeshBasicMaterial).opacity =
        plan.old === 'tab' ? 0 : 0.45 * Math.min(1, plan.peel * 1.5);
      ball.visible =
        plan.old !== 'tab' && plan.old !== 'peeling' && (crumpleK > 0.3 || plan.old !== 'crumpled');
      ball.scale.setScalar(plan.old === 'crumpled' ? 0.4 + crumpleK * 0.6 : 1);
      const inBin = plan.old === 'bin';
      if (inBin && !wasInBin) landedAt = t;
      wasInBin = inBin;
      if (plan.old === 'crumpled') {
        ball.position.copy(paw);
        ball.rotation.set(t * 3, t * 2, 0);
      } else if (plan.old === 'flying') {
        v3(plan.ball, ball.position);
        ball.rotation.set(t * 9, t * 7, 0);
      } else if (inBin) {
        // A bounce off the scraps, then rest.
        const age = t - landedAt;
        const bounce =
          age >= 0 && age < 0.6 ? Math.abs(Math.sin(age * 10)) * Math.exp(-age * 6) * 6 : 0;
        ball.position.set(BIN_LAND.x + 1, BIN_LAND.y - 3 + bounce, BIN_LAND.z + 1);
        ball.rotation.set(0.6, 0.3, 0);
      }
      const age = t - landedAt;
      bin.rotation.z = age >= 0 && age < 1 ? Math.sin(age * 16) * Math.exp(-age * 4) * 0.08 : 0;
      if (finale) ball.visible = true;

      // The fresh label: written on the clipboard, then carried over and stuck on.
      const shown = wiped ? '' : shownText(text, plan.ink);
      if (shown !== lastShown) {
        if (shown.length > lastShown.length) wetUntil = t + WET_FOR;
        lastShown = shown;
      }
      drawFace(shown, wiped ? plan.ink : 0);
      fresh.mat.emissiveIntensity =
        (Math.max(0, wetUntil - t) / WET_FOR) * 0.18 + (plan.inking ? 0.04 : 0);
      clip.getWorldQuaternion(clipQ);
      folder.frame.getWorldQuaternion(frameQ);
      if (plan.label === 'clip') {
        const at = onLeanV(CLIP, 0, CLIP_LABEL_V, 0.3);
        fresh.mesh.position.copy(at);
        fresh.mesh.quaternion.copy(clipQ);
        fresh.mesh.scale.set(1, 1, 1);
      } else if (plan.label === 'lifted') {
        // In the paw, curling up off the sheet and turning to face the tab.
        const turn = plan.step === 'lift' ? 0 : span(p, 0.85, 0.936);
        fresh.mesh.quaternion.slerpQuaternions(clipQ, frameQ, turn);
        curl.setFromAxisAngle(X, plan.backing * 0.5 * (1 - turn));
        fresh.mesh.quaternion.multiply(curl);
        fresh.mesh.position.copy(paw).add(tmp.set(0, -1.2, 1.5));
        fresh.mesh.scale.set(1, 1, 1);
      } else {
        fresh.mesh.position.copy(onLeanV(FOLDER_3D, TAB_3D.u, FOLDER_3D.h + TAB_3D.h / 2, 0.25));
        fresh.mesh.quaternion.copy(frameQ);
        const squash = plan.step === 'press' ? 1 - Math.sin(plan.press * Math.PI) * 0.06 : 1;
        fresh.mesh.scale.set(1 + (1 - squash), squash, 1);
      }

      // The finale: a glint runs across the label, the folder front hops, sparkles.
      const glintMat = glint.material as MeshBasicMaterial;
      const g = finale ? span(finaleFor, 0.35, 1.05) : 0;
      glintMat.opacity = g > 0 && g < 1 ? Math.sin(g * Math.PI) * 0.7 : 0;
      glint.position.set(
        TAB_3D.u - LABEL_3D.w / 2 + g * LABEL_3D.w,
        FOLDER_3D.h + TAB_3D.h / 2,
        0.5,
      );
      const pat = finale ? Math.abs(Math.sin(beats.pat * Math.PI * 2)) : 0;
      folder.lid.rotation.x = 0.05 + pat * 0.05;
      folder.lid.position.y =
        finale && beats.cheer > 0
          ? Math.max(0, Math.sin((finaleFor - 0.6) * 9)) * 1.5 * Math.exp(-(finaleFor - 0.6) * 2)
          : 0;

      sparks.points.visible = finale && finaleFor > 0.4;
      if (sparks.points.visible) {
        const s = finaleFor - 0.4;
        const c = onLeanV(FOLDER_3D, TAB_3D.u, FOLDER_3D.h + TAB_3D.h / 2, 3);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 5 + Math.min(1, s * 1.6) * (10 + hash(i + 70) * 12);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 10;
          sparks.set(i, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.7 + rise, c.z + 4);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }

      // Steam curling off the tea.
      mug.top.getWorldPosition(tipWorld);
      for (let i = 0; i < STEAM; i++) {
        const kk = (t * 0.35 + hash(i + 5)) % 1;
        steam.set(
          i,
          tipWorld.x + Math.sin(t * 2 + i * 1.3) * (1 + kk * 3),
          tipWorld.y + 1 + kk * 16,
          tipWorld.z + Math.cos(t * 1.7 + i) * 1.5,
        );
      }
      steam.mat.opacity = 0.5;
      steam.done();

      // Dust drifting in the lamp's light.
      for (let i = 0; i < MOTES; i++) {
        const kk = (t * 0.05 + hash(i)) % 1;
        const a = t * 0.4 + i * 1.7;
        motes.set(
          i,
          BULB.x - 40 + hash(i + 7) * 36 + Math.sin(a) * 4,
          -(BULB.y + 52) + kk * 48,
          BULB.z + 14 + Math.cos(a) * 6,
        );
      }
      motes.mat.opacity = 0.5 + Math.sin(t * 1.3) * 0.15;
      motes.done();
    },
  };
}
