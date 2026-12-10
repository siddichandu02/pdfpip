/*
 * Screenshot beautifier scene in 3D. The user's screenshot lies on a framer's
 * turntable that leans on a stand; Pip, in a tool belt with a pouch of nails,
 * stands on a low step beside it with a claw hammer. The turntable turns each
 * bare side round to Pip in turn (Pip's other paw pushes the rim along), a
 * stick hops from where the helper drops it onto that side, standing a little
 * proud, and Pip knocks in two nails, each with a slow lift and a quick
 * strike (a spark, a puff of sawdust, the stick drops flush), all in step
 * with the real progress. Meanwhile the coloured background blooms out from
 * behind the screenshot. Finale: the framed picture lifts off the turntable
 * and goes up on the nail on the wall, swings and settles, a gallery light
 * comes on with dust in its beam, a glint runs across the glass and Pip
 * cheers with the hammer held high. The numbers live in framePlan.ts.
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
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, dotTexture, hash } from './props3d';
import { aliveness, world, type Pilot, type PilotContext } from './pilot';
import {
  BAR,
  DISC,
  DROP,
  FRAME_FLOOR,
  FRAME_SCALE as S,
  FRAME_TURN,
  HUNG_3D,
  NAILS,
  NAIL_3D,
  OUT,
  PIC,
  PILE_X,
  PIP_Z,
  PROUD,
  SIDES,
  SIDE_COUNT,
  STEP_H,
  WALL_Z,
  discAngle,
  frameFinale,
  frameTrip,
  hammerSwing,
  matAt,
  nailOf,
  nailSpot,
  nailSunk,
  onDisc,
  proudOf,
  sideMiddle,
  sidesAt,
  standAt,
  standFor,
  stickArc,
} from './framePlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const WOOD = new Color('#8a6a52');
const STICKS = ['#b9834f', '#dcaa72'];
/** The frame's sticks are this deep; nails stand this far out of a stick before they go in. */
const STICK_D = 3.4;
const NAIL_OUT = 2.6;
/** The framing hammer, in model units: a long handle from the paw to the head, and the striking face. */
const HANDLE = 15;
const FACE_Z = -3.2;
/** The framer's bench at the back left: middle of its top (scene units). */
const BENCH = { x: 84, y: 146, z: -18 };
const INNER = { w: OUT.w - BAR * 2, h: OUT.h - BAR * 2 };
/** How far below the nail the picture's middle hangs. */
const DROP_HANG = HUNG_3D.y - NAIL_3D.y;
const DUST = 12;
const MOTES = 16;
const SHIMMER = 14;
const SPARKS = 16;

/** Body-space paw spots: the hammer held ready, the other paw at rest. */
const READY_PAW = new Vector3(-5, 17, 9);
const READY_AIM = new Vector3(0.45, 0.85, 0.3).normalize();
const REST_R = new Vector3(8.5, 9, 3);
const REST_L = new Vector3(-8.5, 9, 3);
/** The handle's way at the strike: level, pointing at the nail from Pip's side. */
const STRIKE_AIM = new Vector3(1, 0.12, 0).normalize();
/** How far the hammer winds back at the top of its lift (radians). */
const WIND = 1.15;

/** A claw hammer: wooden handle with a grip wrap in the accent, steel head across its end. */
function buildHammer(track: Track, wood: Material, steel: Material, wrap: Material): Tool {
  const group = new Group();
  group.name = 'hammer';
  const handle = new Mesh(track(new CylinderGeometry(0.62, 0.8, HANDLE + 2, 6)), wood);
  handle.position.y = -HANDLE / 2 + 1;
  const grip = new Mesh(track(new CylinderGeometry(0.92, 0.92, 3.2, 6)), wrap);
  grip.position.y = 0.6;
  group.add(handle, grip);
  // The head lies across the handle's end: face toward -z, claw curling back toward +z.
  const head = new Group();
  head.position.y = -HANDLE;
  const body = new Mesh(track(new BoxGeometry(2, 2, 3.6)), steel);
  body.position.z = -0.6;
  const face = new Mesh(track(new CylinderGeometry(1.25, 1.25, 1.2, 8)), steel);
  face.rotation.x = Math.PI / 2;
  face.position.z = FACE_Z + 0.6;
  head.add(body, face);
  [-0.5, 0.5].forEach((x) => {
    const claw = new Mesh(track(new ConeGeometry(0.5, 3.4, 4)), steel);
    claw.rotation.x = Math.PI / 2 + 0.5;
    claw.position.set(x, -0.6, 2.4);
    head.add(claw);
  });
  group.add(head);
  const tip = new Object3D();
  tip.name = 'hammer-face';
  tip.position.set(0, -HANDLE, FACE_Z);
  group.add(tip);
  return { group, tip };
}

/** A box stretched from a to b (both in the same space), for the stand's legs and the wire. */
function beam(a: Vector3, b: Vector3, w: number, mat: Material, track: Track) {
  const mesh = new Mesh(track(new BoxGeometry(w, w, a.distanceTo(b))), mat);
  mesh.position.lerpVectors(a, b, 0.5);
  mesh.lookAt(b);
  return mesh;
}

/** The screenshot: a little app window, or the user's picture cropped to fill. */
function shotTexture(track: Track, url: string | undefined, accent: Color) {
  const w = PIC.w * 4;
  const h = PIC.h * 4;
  const { tex, g } = canvasTexture(track, w, h, (c) => {
    c.fillStyle = '#f5f3ff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e3def8';
    c.fillRect(0, 0, w, 24);
    ['#ff6b8b', '#ffc857', '#3ddc97'].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(14 + i * 13.6, 12, 4.4, 0, Math.PI * 2);
      c.fill();
    });
    c.fillStyle = `#${accent.getHexString()}`;
    c.fillRect(16, 40, w * 0.5, 12);
    c.fillStyle = '#c7c0e6';
    c.fillRect(16, 64, w * 0.7, 8);
    c.fillRect(16, 80, w * 0.6, 8);
    c.fillStyle = '#ffd1dc';
    c.fillRect(w * 0.62, 40, w * 0.3, h - 56);
  });
  if (url && g) {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || w;
      const ih = img.naturalHeight || h;
      const scale = Math.max(w / iw, h / ih);
      g.drawImage(img, (w - iw * scale) / 2, (h - ih * scale) / 2, iw * scale, ih * scale);
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  return tex;
}

/** Builds the Screenshot beautifier scene's 3D cast and returns its per-frame update. */
export function framePilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const mat = (color: Color | string, extra: object = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra }));
  const wood = mat(WOOD);
  const steel = mat('#d9d4ea', { roughness: 0.3, metalness: 0.7, flatShading: false });
  const brass = mat('#d9a441', { roughness: 0.35, metalness: 0.6 });
  const accentMat = mat(ctx.accent);
  const stickMats = STICKS.map((c) => mat(c));

  // The stand: a post up to the turntable's hub, two feet and a back leg.
  const stand = new Group();
  stand.name = 'stand';
  const hub = world(DISC.x, DISC.y, DISC.z - 4);
  stand.add(beam(world(DISC.x, FRAME_FLOOR - 2, -6), hub, 4, wood, track));
  [-1, 1].forEach((s) =>
    stand.add(
      beam(
        world(DISC.x - s * 24, FRAME_FLOOR - 1.2, -2),
        world(DISC.x + s * 24, FRAME_FLOOR - 1.2, -10),
        2.6,
        wood,
        track,
      ),
    ),
  );
  stand.add(
    beam(world(DISC.x, DISC.y - 6, -5), world(DISC.x, FRAME_FLOOR - 1, -40), 3, wood, track),
  );
  ctx.scene.add(stand);

  // The turntable: a wooden base and a felt top that spins, with ticks round its rim.
  const table = new Group();
  table.name = 'turntable';
  table.position.copy(world(DISC.x, DISC.y, DISC.z));
  table.rotation.x = -DISC.lean;
  ctx.scene.add(table);
  const base = new Mesh(track(new CylinderGeometry(DISC.r + 2, DISC.r + 2, 3, 32)), wood);
  base.rotation.x = Math.PI / 2;
  base.position.z = -1.6;
  const ring = new Mesh(track(new TorusGeometry(DISC.r + 1, 0.7, 4, 40)), brass);
  ring.position.z = 0.1;
  table.add(base, ring);
  const spin = new Group();
  spin.name = 'turntable-top';
  table.add(spin);
  const felt = new Mesh(
    track(new CylinderGeometry(DISC.r, DISC.r, 1.2, 32)),
    mat(ctx.accent.clone().lerp(INK, 0.55), { roughness: 1 }),
  );
  felt.rotation.x = Math.PI / 2;
  felt.position.z = 0.6;
  spin.add(felt);
  const tickGeo = track(new BoxGeometry(1, 4, 0.4));
  const tickMat = mat(PAPER.clone().lerp(INK, 0.2));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tick = new Mesh(tickGeo, tickMat);
    tick.position.set(Math.cos(a) * (DISC.r - 3), Math.sin(a) * (DISC.r - 3), 1.35);
    tick.rotation.z = a + Math.PI / 2;
    spin.add(tick);
  }
  // A brass peg on the rim to push it round by.
  const peg = new Mesh(track(new CylinderGeometry(1.2, 1.2, 4, 8)), brass);
  peg.rotation.x = Math.PI / 2;
  peg.position.set(-(DISC.r - 2.5), -10, 2.6);
  spin.add(peg);

  // The picture: backing, the background that blooms in, the screenshot and its shadow.
  const frame = new Group();
  frame.name = 'picture';
  ctx.scene.add(frame);
  const backing = new Mesh(track(new BoxGeometry(INNER.w, INNER.h, 0.8)), mat('#ece8f7'));
  backing.position.z = -0.4;
  frame.add(backing);
  const bloom = canvasTexture(track, INNER.w * 3, INNER.h * 3, () => undefined);
  const matMesh = new Mesh(
    track(new PlaneGeometry(INNER.w, INNER.h)),
    track(new MeshBasicMaterial({ map: bloom.tex, transparent: true, depthWrite: false })),
  );
  matMesh.name = 'mat';
  matMesh.position.z = 0.05;
  frame.add(matMesh);
  const shadowMat = track(
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false }),
  );
  const shadow = new Mesh(track(new PlaneGeometry(PIC.w, PIC.h)), shadowMat);
  shadow.position.z = 0.12;
  const shot = new Mesh(
    track(new PlaneGeometry(PIC.w, PIC.h)),
    track(
      new MeshStandardMaterial({
        map: shotTexture(track, ctx.thumbs[0], ctx.accent),
        roughness: 0.5,
      }),
    ),
  );
  shot.name = 'screenshot';
  shot.position.z = 0.2;
  frame.add(shadow, shot);
  let bloomLevel = -1;
  /** Draws the background out to share r of the way to the corners, with a bright rim while it grows. */
  const drawBloom = (r: number) => {
    const g = bloom.g;
    const { width: w, height: h } = bloom.canvas;
    if (!g) return;
    g.clearRect(0, 0, w, h);
    if (r <= 0) return;
    const reach = Math.hypot(w / 2, h / 2) * 1.02 * r;
    g.save();
    g.beginPath();
    g.arc(w / 2, h / 2, reach, 0, Math.PI * 2);
    g.clip();
    const grad = g.createRadialGradient(
      w * 0.2,
      h * 0.15,
      0,
      w * 0.2,
      h * 0.15,
      Math.max(w, h) * 1.1,
    );
    grad.addColorStop(0, '#7c5cff');
    grad.addColorStop(0.55, '#ff6b8b');
    grad.addColorStop(1, '#ffc857');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.restore();
    if (r < 1) {
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2, reach, 0, Math.PI * 2);
      g.stroke();
    }
    bloom.tex.needsUpdate = true;
  };

  // The four sticks, each with its two nails; and glass over the lot for the finale.
  const sides = SIDES.map((s, k) => {
    const stick = new Mesh(track(new BoxGeometry(s.w, s.h, STICK_D)), stickMats[k % 2]);
    stick.name = `frame-side-${k}`;
    stick.visible = false;
    frame.add(stick);
    const home = sideMiddle(k);
    const nails = Array.from({ length: NAILS }, (_, j) => {
      const n = new Group();
      n.name = `nail-${k}-${j}`;
      const shank = new Mesh(track(new CylinderGeometry(0.28, 0.2, 5, 5)), steel);
      shank.rotation.x = Math.PI / 2;
      shank.position.z = -2.5;
      const cap = new Mesh(track(new CylinderGeometry(0.85, 0.85, 0.4, 8)), steel);
      cap.rotation.x = Math.PI / 2;
      n.add(shank, cap);
      n.visible = false;
      frame.add(n);
      return n;
    });
    return { stick, home, nails };
  });
  const glass = new Mesh(
    track(new PlaneGeometry(INNER.w, INNER.h)),
    track(
      new MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        roughness: 0.05,
        metalness: 0.2,
        depthWrite: false,
      }),
    ),
  );
  glass.name = 'glass';
  glass.position.z = STICK_D - 0.4;
  frame.add(glass);
  const glintMat = track(
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glint = new Mesh(track(new PlaneGeometry(5, INNER.h * 0.9)), glintMat);
  glint.rotation.z = 0.35;
  glint.position.z = STICK_D - 0.3;
  frame.add(glint);
  // The hanging wire, from two eyes on the back of the frame up to the nail.
  const wireMat = mat('#4b4466');
  const wire = new Group();
  [-1, 1].forEach((s) =>
    wire.add(
      beam(
        new Vector3(s * (OUT.w / 2 - 10), OUT.h / 2 - 3, -0.8),
        new Vector3(0, DROP_HANG, -0.8),
        0.5,
        wireMat,
        track,
      ),
    ),
  );
  wire.visible = false;
  frame.add(wire);

  // The pile of sticks on the floor at the right, waiting to go on.
  const pile = SIDES.map((_, i) => {
    const m = new Mesh(track(new BoxGeometry(26, 3.6, 4)), stickMats[i % 2]);
    m.position.copy(world(PILE_X, FRAME_FLOOR - 1.8 - i * 3.6, 6));
    m.rotation.y = (i % 2 ? -0.08 : 0.06) + 0.2;
    ctx.scene.add(m);
    return m;
  });

  // The wall: a picture rail, the nail, and a picture light above it.
  const rail = new Mesh(track(new BoxGeometry(132, 2.4, 2)), mat('#4b4466'));
  rail.position.copy(world(230, 1, WALL_Z));
  const wallNail = new Mesh(track(new CylinderGeometry(0.9, 0.9, 3, 8)), steel);
  wallNail.rotation.x = Math.PI / 2;
  wallNail.position.copy(world(NAIL_3D.x, NAIL_3D.y, WALL_Z + 1.5));
  wallNail.name = 'wall-nail';
  const lamp = new Mesh(track(new CylinderGeometry(2.4, 3.6, 5, 10, 1, true)), brass);
  lamp.position.copy(world(NAIL_3D.x, -4, WALL_Z + 18));
  lamp.rotation.x = 0.5;
  ctx.scene.add(rail, wallNail, lamp);
  const beamMat = track(
    new MeshBasicMaterial({
      color: '#fff2c4',
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  const cone = new Mesh(track(new ConeGeometry(46, 88, 24, 1, true)), beamMat);
  cone.position.copy(world(NAIL_3D.x, 38, WALL_Z + 8));
  cone.rotation.x = -0.12;
  cone.renderOrder = 5;
  ctx.scene.add(cone);
  const glow = new PointLight('#ffe2a8', 0, 160, 1.6);
  glow.position.copy(world(NAIL_3D.x, 30, WALL_Z + 34));
  ctx.scene.add(glow);
  const motes = buildPoints(MOTES, 2.2, new Color('#fff4d6'), track, true);
  motes.points.visible = false;
  ctx.scene.add(motes.points);

  // A framer's bench on the left: a mitre box with its saw, a glue pot and corner clamps.
  const bench = new Group();
  bench.name = 'bench';
  const top = new Mesh(track(new BoxGeometry(76, 4, 26)), wood);
  top.position.copy(world(BENCH.x, BENCH.y + 2, BENCH.z));
  bench.add(top);
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const leg = new Mesh(track(new BoxGeometry(3.4, FRAME_FLOOR - BENCH.y - 4, 3.4)), wood);
      leg.position.copy(
        world(BENCH.x + sx * 33, (FRAME_FLOOR + BENCH.y + 4) / 2, BENCH.z + sz * 9),
      );
      bench.add(leg);
    }),
  );
  const boxMat = mat('#c99a66');
  const mitreBase = new Mesh(track(new BoxGeometry(30, 2.4, 10)), boxMat);
  mitreBase.position.copy(world(BENCH.x - 14, BENCH.y - 1.2, BENCH.z + 2));
  bench.add(mitreBase);
  [-1, 1].forEach((sz) => {
    const wall = new Mesh(track(new BoxGeometry(30, 7, 1.6)), boxMat);
    wall.position.copy(world(BENCH.x - 14, BENCH.y - 5.8, BENCH.z + 2 + sz * 4.2));
    bench.add(wall);
  });
  // A stick waiting in the box, and the back saw resting across it at 45 degrees.
  const waiting = new Mesh(track(new BoxGeometry(26, 3.6, 4)), stickMats[1]);
  waiting.position.copy(world(BENCH.x - 14, BENCH.y - 4.2, BENCH.z + 2));
  bench.add(waiting);
  const saw = new Group();
  const blade = new Mesh(track(new BoxGeometry(24, 7, 0.4)), steel);
  const spine = new Mesh(track(new BoxGeometry(24, 1.4, 1)), brass);
  spine.position.y = 4;
  const handle = new Mesh(track(new BoxGeometry(6, 8, 2)), accentMat);
  handle.position.set(14, 3, 0);
  saw.add(blade, spine, handle);
  saw.position.copy(world(BENCH.x - 16, BENCH.y - 9, BENCH.z + 2));
  saw.rotation.set(0, Math.PI / 4, -0.08);
  bench.add(saw);
  const pot = new Mesh(track(new CylinderGeometry(4, 3.6, 7, 10)), mat('#fbf9ff'));
  pot.position.copy(world(BENCH.x + 14, BENCH.y - 3.5, BENCH.z - 2));
  const brush = new Mesh(track(new CylinderGeometry(0.5, 0.5, 11, 5)), wood);
  brush.position.copy(world(BENCH.x + 15.5, BENCH.y - 9, BENCH.z - 2));
  brush.rotation.z = -0.25;
  bench.add(pot, brush);
  // Two corner clamps, ready for the next frame.
  [0, 1].forEach((i) => {
    const clamp = new Group();
    const a = new Mesh(track(new BoxGeometry(9, 2.2, 2.2)), accentMat);
    a.position.x = 4.5;
    const b = new Mesh(track(new BoxGeometry(2.2, 9, 2.2)), accentMat);
    b.position.y = 4.5;
    const screw = new Mesh(track(new CylinderGeometry(0.5, 0.5, 6, 5)), steel);
    screw.rotation.z = Math.PI / 4;
    screw.position.set(5.5, 5.5, 0);
    clamp.add(a, b, screw);
    clamp.position.copy(world(BENCH.x + 26 - i * 6, BENCH.y - 1.1, BENCH.z + 6 + i * 2));
    clamp.rotation.set(-Math.PI / 2, 0, 0.3 + i * 0.5);
    bench.add(clamp);
  });
  ctx.scene.add(bench);

  // The step, Pip and its kit.
  const mid = (standFor(0) + standFor(1)) / 2;
  const step = new Mesh(track(new BoxGeometry(34, STEP_H, 20)), wood);
  step.name = 'step';
  step.position.copy(world(mid, FRAME_FLOOR - STEP_H / 2, PIP_Z));
  ctx.scene.add(step);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.root.scale.setScalar(S);
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  ctx.scene.add(fox.root);
  const hammer = buildHammer(track, wood, steel, accentMat);
  fox.gripL.add(hammer.group);

  // A leather tool belt round the waist, a pouch of nails on the front.
  const leather = mat('#8a5a3c', { roughness: 0.9, side: DoubleSide });
  const belt = new Mesh(track(new CylinderGeometry(11.7, 12.15, 2.4, 4, 1, true)), leather);
  belt.name = 'tool-belt';
  belt.rotation.y = Math.PI / 4;
  belt.scale.z = 0.8;
  belt.position.y = 5;
  const buckle = new Mesh(track(new BoxGeometry(2.6, 2.2, 0.6)), brass);
  buckle.position.set(0, 5, 6.7);
  const pouch = new Mesh(track(new BoxGeometry(4.4, 4.6, 2.2)), leather);
  pouch.position.set(-5.2, 3.2, 5.6);
  pouch.rotation.y = -0.6;
  fox.body.add(belt, buckle, pouch);
  [-1, 0, 1].forEach((j) => {
    const n = new Mesh(track(new CylinderGeometry(0.35, 0.25, 3, 5)), steel);
    n.position.set(-5.2 + j * 1.1, 6.2, 5.6 + j * 0.3);
    n.rotation.z = j * 0.2;
    fox.body.add(n);
  });

  // Sawdust and a spark where a nail goes home, a shimmer round the blooming background, finale sparkles.
  const dust = buildPoints(DUST, 2.2, new Color('#e8c394'), track, false);
  dust.mat.blending = NormalBlending;
  dust.points.visible = false;
  ctx.scene.add(dust.points);
  const sparkMat = track(
    new MeshBasicMaterial({
      color: '#fff7d1',
      map: dotTexture(track),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const spark = new Mesh(track(new PlaneGeometry(9, 9)), sparkMat);
  spark.renderOrder = 6;
  ctx.scene.add(spark);
  const shimmer = buildPoints(SHIMMER, 3, new Color('#fff4c9'), track, true);
  shimmer.points.visible = false;
  ctx.scene.add(shimmer.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const DOWN = new Vector3(0, -1, 0);
  const Z = new Vector3(0, 0, 1);
  const leanQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -DISC.lean);
  const spinQ = new Quaternion();
  const swingQ = new Quaternion();
  const turnQ = new Quaternion();
  const p3 = { x: 0, y: 0, z: 0 };
  const a3 = { x: 0, y: 0, z: 0 };
  const b3 = { x: 0, y: 0, z: 0 };
  const tipLocal = hammer.tip.position.clone().multiplyScalar(S);
  const target = new Vector3();
  const tmp = new Vector3();
  const paw = new Vector3();
  const pawB = new Vector3();
  const aim = new Vector3();
  const aimB = new Vector3();
  const hitSpot = new Vector3();
  const nailWorld = new Vector3();
  let hitAt = -10;
  let lastSunk = 0;
  let finaleFor = -1;
  let start: ArmPose | null = null;

  /** Where the hammer's face sits, relative to the paw, with the handle pointing along `dir`. */
  const faceOffset = (dir: Vector3, out: Vector3) =>
    out.copy(tipLocal).applyQuaternion(turnQ.setFromUnitVectors(DOWN, dir));
  /** Nail j of side k's head, in the world, with the picture turned to `angle`. */
  const nailAt = (k: number, j: number, angle: number, out: Vector3) => {
    const n = nailSpot(k, j);
    const sunk = nailSunk(k, j, lastP);
    onDisc(n.u, n.v, STICK_D + proudOf(k, lastP) + (1 - sunk) * NAIL_OUT, angle, p3);
    return out.set(p3.x, p3.y, p3.z);
  };
  /** The paw that strikes nail j of side k: the hammer's face on the nail head, handle level. */
  const strikePaw = (k: number, j: number, out: Vector3) => {
    nailAt(k, j, ((k + 1) * Math.PI) / 2, out);
    return out.sub(faceOffset(STRIKE_AIM, tmp));
  };
  let lastP = 0;

  return {
    update(progress, t, dt) {
      lastP = progress;
      const trip = frameTrip(progress);
      const finale = trip.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = frameFinale(Math.max(0, finaleFor));
      const on = sidesAt(progress);
      const angle = discAngle(progress);
      if (!finale) start = null;

      // The turntable's top and the picture turn together; in the finale the picture goes up the wall.
      spin.rotation.z = angle;
      spinQ.setFromAxisAngle(Z, angle);
      if (!finale) {
        onDisc(0, 0, 0, 0, p3);
        frame.position.set(p3.x, p3.y, p3.z);
        frame.quaternion.copy(leanQ).multiply(spinQ);
      } else {
        const f = beats.lift;
        onDisc(0, 0, 0, 0, p3);
        const up = f < 1 ? 0 : 1;
        const rise = Math.min(1, f / 0.65);
        const back = Math.max(0, (f - 0.35) / 0.65);
        tmp.set(
          p3.x + (HUNG_3D.x - p3.x) * f,
          p3.y + (-HUNG_3D.y - p3.y) * rise * rise * (3 - 2 * rise),
          p3.z + (WALL_Z + 1.2 - p3.z) * back * back * (3 - 2 * back),
        );
        frame.quaternion.copy(leanQ).slerp(new Quaternion(), f);
        if (up) {
          // Swinging from the nail: the picture's middle goes round it.
          swingQ.setFromAxisAngle(Z, beats.swing);
          world(NAIL_3D.x, NAIL_3D.y, WALL_Z + 1.2, target);
          tmp.set(0, -DROP_HANG, 0).applyQuaternion(swingQ).add(target);
          frame.quaternion.copy(swingQ);
        }
        frame.position.copy(tmp);
      }
      frame.updateMatrixWorld(true);
      wire.visible = finale && beats.lift >= 1;

      // The background blooms out from behind the screenshot; redrawn only when it has grown a step.
      const m = matAt(progress);
      const level = Math.round(m * 48);
      if (level !== bloomLevel) {
        bloomLevel = level;
        drawBloom(level / 48);
      }
      shadowMat.opacity = 0.25 * m;
      shadow.position.set(0.6 * m, -1.6 * m, 0.12);

      // The sticks: flush or proud on the frame, hopping from the drop, or not yet on.
      sides.forEach((s, k) => {
        const flying = trip.step === 'fly' && trip.k === k;
        s.stick.visible = k < on || flying;
        if (flying) {
          const e = trip.w;
          const a = ((k + 1) * Math.PI) / 2;
          onDisc(s.home.u, s.home.v, STICK_D / 2 + PROUD, a, b3);
          stickArc(DROP_WORLD, b3, e, a3);
          s.stick.position.copy(frame.worldToLocal(tmp.set(a3.x, a3.y, a3.z)));
          s.stick.rotation.set((1 - e) * Math.PI * 2, 0, (1 - e) * 0.9);
        } else {
          s.stick.position.set(s.home.u, s.home.v, STICK_D / 2 + proudOf(k, progress));
          s.stick.rotation.set(0, 0, 0);
        }
        s.nails.forEach((n, j) => {
          const knocking = trip.step === 'knock' && trip.k === k;
          n.visible = k < on && (!knocking || nailOf(trip.w).j >= j);
          if (!n.visible) return;
          const spot = nailSpot(k, j);
          const sunk = nailSunk(k, j, progress);
          n.position.set(spot.u, spot.v, STICK_D + proudOf(k, progress) + (1 - sunk) * NAIL_OUT);
        });
      });
      pile.forEach((pc, i) => (pc.visible = i < SIDE_COUNT - on - (trip.step === 'fly' ? 1 : 0)));

      // A nail just went home: note where, for the spark and the sawdust.
      let sunkNow = 0;
      for (let k = 0; k < SIDE_COUNT; k++)
        for (let j = 0; j < NAILS; j++) sunkNow += nailSunk(k, j, progress) >= 1 ? 1 : 0;
      if (sunkNow > lastSunk && trip.step === 'knock') {
        const n = nailOf(trip.w);
        nailAt(trip.k, n.j, angle, hitSpot);
        hitAt = t;
      }
      if (sunkNow < lastSunk) hitAt = -10;
      lastSunk = sunkNow;

      // Pip shuffles along the step, hops in the finale and turns to the viewer.
      fox.root.position.copy(
        world(standAt(progress), FRAME_FLOOR - STEP_H - (finale ? beats.hop * 7 : 0), PIP_Z),
      );
      fox.root.rotation.set(0.03, FRAME_TURN - (finale ? beats.cheer * 0.85 : 0), 0);
      aliveness(fox, t, 0, 0);
      fox.root.updateMatrixWorld(true);
      if (finale && !start) start = snapshot(fox);

      // Hammer paw: held ready, or on its way to a nail, lifting and striking.
      const readyPaw = (out: Vector3) => fox.body.localToWorld(out.copy(READY_PAW));
      const swingAim = (lift: number, out: Vector3) => {
        const th = lift * WIND;
        return out.set(Math.cos(th), 0.12 + lift * 0.25, Math.sin(th)).normalize();
      };
      readyPaw(paw);
      aim.copy(READY_AIM);
      if (trip.step === 'knock') {
        const n = nailOf(trip.w);
        const swing = hammerSwing(n.w);
        strikePaw(trip.k, n.j, pawB);
        swingAim(swing.lift, aimB);
        let from = 1;
        if (n.j === 0) from = Math.min(1, n.w / 0.12);
        else if (n.w < 0.12) {
          // Across to the second nail, the face just off the stick.
          strikePaw(trip.k, 0, paw);
          aim.copy(STRIKE_AIM);
          from = n.w / 0.12;
        }
        const back = n.j === NAILS - 1 ? Math.max(0, (n.w - 0.9) / 0.1) : 0;
        const k1 = from * from * (3 - 2 * from);
        paw.lerp(pawB, k1);
        aim.lerp(aimB, k1).normalize();
        if (back > 0) {
          readyPaw(pawB);
          paw.lerp(pawB, back * back * (3 - 2 * back));
          aim.lerp(READY_AIM, back).normalize();
        }
      }
      if (!finale && trip.step !== 'wait') {
        target.copy(paw).add(faceOffset(aim, tmp));
        reachWithTip(fox, 'L', hammer, target, aim);
      } else holdAt(fox, 'L', REST_L.clone().add(tmp.set(1, 6, 3)), READY_AIM);

      // Other paw: steadies the stick, reaches for the one hopping over, or pushes the turntable round.
      if (trip.step === 'knock') {
        const n = nailOf(trip.w);
        nailAt(trip.k, NAILS - 1 - n.j, ((trip.k + 1) * Math.PI) / 2, target);
        target.z += 1.5;
        fox.body.worldToLocal(target);
        holdAt(fox, 'R', target, tmp.set(0, -0.3, -1).normalize());
      } else if (trip.step === 'fly') {
        const h = sideMiddle(trip.k);
        onDisc(h.u, h.v, 8, ((trip.k + 1) * Math.PI) / 2, p3);
        fox.body.worldToLocal(target.set(p3.x, p3.y, p3.z));
        target.lerp(REST_R, 0.4);
        holdAt(fox, 'R', target, DOWN);
      } else if (trip.step === 'turn') {
        // The rim point that was due left when this turn began, carried round with it.
        const a0 = angle - (trip.w * trip.w * (3 - 2 * trip.w) * Math.PI) / 2;
        const rim = Math.PI + (angle - a0) - 0.15;
        target.set(Math.cos(rim) * DISC.r, Math.sin(rim) * DISC.r, 3);
        table.localToWorld(target);
        fox.body.worldToLocal(target);
        holdAt(fox, 'R', target, tmp.set(0.3, -0.5, -1).normalize());
      } else holdAt(fox, 'R', REST_R, DOWN);

      if (finale && start) {
        const now = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, start, now, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const before = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, before, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);

      // Pip watches the nail, the stick on its way, the turning table, then the picture going up.
      let look: Vector3 | null = null;
      if (trip.step === 'knock') look = nailAt(trip.k, nailOf(trip.w).j, angle, nailWorld);
      else if (trip.step === 'fly') look = world(DROP.x - 30, DROP.y - 30, 0, nailWorld);
      else if (trip.step === 'turn' || trip.step === 'intro' || trip.step === 'wait')
        look = world(DISC.x, DISC.y, 0, nailWorld);
      else if (beats.cheer < 0.3) look = frame.getWorldPosition(nailWorld);
      if (look) {
        const x = fox.root.position.x;
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.35, (look.y + 100) / 110)),
          Math.max(-0.5, Math.min(0.5, (look.x - x) / 160 - 0.5)),
          trip.step === 'wait' ? Math.sin(t * 3) * 0.08 : 0,
        );
      } else fox.head.rotation.set(-0.06, -0.15, Math.sin(t * 6) * 0.08);
      const sinceHit = t - hitAt;
      const perk = finale ? 0.2 : sinceHit < 0.3 ? 0.18 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Spark and sawdust where the nail went home.
      sparkMat.opacity = sinceHit < 0.18 ? 1 - sinceHit / 0.18 : 0;
      spark.position.copy(hitSpot).add(tmp.set(0, 0, 1));
      spark.scale.setScalar(0.6 + sinceHit * 5);
      dust.points.visible = sinceHit < 0.6;
      if (dust.points.visible) {
        for (let i = 0; i < DUST; i++) {
          const a = hash(i + 3) * Math.PI * 2;
          const r = 1 + sinceHit * (10 + hash(i + 9) * 9);
          dust.set(
            i,
            hitSpot.x + Math.cos(a) * r * 0.7,
            hitSpot.y + Math.abs(Math.sin(a)) * r * 0.5 - sinceHit * sinceHit * 40,
            hitSpot.z + 1 + hash(i + 5) * 4,
          );
        }
        dust.mat.opacity = 1 - sinceHit / 0.6;
        dust.done();
      }

      // A shimmer round the edge of the blooming background.
      shimmer.points.visible = m > 0 && m < 1;
      if (shimmer.points.visible) {
        const r = Math.hypot(INNER.w / 2, INNER.h / 2) * 1.02 * (level / 48);
        for (let i = 0; i < SHIMMER; i++) {
          const a = (i / SHIMMER) * Math.PI * 2 + t * 0.8;
          const x = Math.max(-INNER.w / 2, Math.min(INNER.w / 2, Math.cos(a) * r));
          const y = Math.max(-INNER.h / 2, Math.min(INNER.h / 2, Math.sin(a) * r));
          frame.localToWorld(tmp.set(x, y, 0.6));
          shimmer.set(i, tmp.x, tmp.y, tmp.z);
        }
        shimmer.mat.opacity = 0.5 + Math.sin(t * 9) * 0.3;
        shimmer.done();
      }

      // The finale: glass catches a glint, the light comes on with dust in its beam.
      glass.visible = finale;
      (glass.material as MeshStandardMaterial).opacity = finale ? 0.14 * beats.lift : 0;
      glintMat.opacity =
        finale && beats.glint > 0 && beats.glint < 1 ? Math.sin(beats.glint * Math.PI) * 0.7 : 0;
      glint.position.x = -INNER.w / 2 + beats.glint * INNER.w;
      beamMat.opacity = 0.16 * beats.light;
      glow.intensity = 900 * beats.light;
      motes.points.visible = beats.light > 0;
      if (motes.points.visible) {
        for (let i = 0; i < MOTES; i++) {
          const fall = (t * 0.06 + hash(i + 31)) % 1;
          motes.set(
            i,
            NAIL_3D.x + (hash(i + 11) - 0.5) * 70 * fall + Math.sin(t + i) * 2,
            -(4 + fall * 80),
            WALL_Z + 12 + hash(i + 17) * 10,
          );
        }
        motes.mat.opacity = 0.7 * beats.light;
        motes.done();
      }
      sparks.points.visible = finale && beats.lift >= 1;
      if (sparks.points.visible) {
        const age = finaleFor - 1;
        frame.getWorldPosition(target);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 34 + Math.min(1, age * 1.5) * (10 + hash(i + 70) * 20);
          const rise = ((age * 0.4 + hash(i + 90)) % 1) * 10;
          sparks.set(
            i,
            target.x + Math.cos(a) * r * 1.2,
            target.y + Math.sin(a) * r * 0.8 + rise,
            target.z + 4,
          );
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}

const DROP_WORLD = { x: DROP.x, y: -DROP.y, z: DROP.z };
