/*
 * Extract images scene in 3D. The user's PDF page lies on the ground as a
 * little pond under a sheet of moving water: soft waves, rings round the
 * float, glints, a drifting lily pad, reeds that sway at the back. Pip, in a
 * bucket hat with a fly pinned to the band, sits on an upturned crate with a
 * fishing rod in its right paw. For each picture the hook is cast out and
 * lands with a plop, the float bobs, nibbles twitch it, then a bite pulls it
 * under with a splash. Pip strikes, the left paw winds the reel, and a card
 * with the real picture rises out of the water, dripping. The rod swings
 * over the tin bucket and the line pays out until the card drops in among
 * the others (the water inside slops and the counter on the front ticks
 * up). Finale: the rod goes to lean on the bucket, the bucket sparkles and
 * Pip cheers with a hop off the crate. The numbers live in fishingPlan.ts.
 */
import {
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  BoxGeometry,
  type BufferAttribute,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, hash, pageTexture, photoTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BUCKET_3D,
  CARD_3D,
  CRATE,
  DANGLE,
  FISH_FLOOR,
  FISH_SCALE as S,
  FLOAT_AT,
  HOOK_DOWN,
  PIP_TURN,
  PIP_X,
  PIP_Z,
  POND_3D,
  ROD_LEN,
  ROD_PARK,
  SHOW_IN_BUCKET,
  bucketSlot,
  catchCount,
  catchPlan,
  fishFinale,
  type Pt3,
} from './fishingPlan';

/** Card meshes kept; catches reuse them in turn (one on the hook plus the ones shown in the bucket). */
const MAX_CARDS = 8;
/** How far the rod's butt reaches behind the paw, and where the reel sits on it. */
const BUTT = 12;
const REEL_AT = -4;
const DRIPS = 10;
const SPLASH = 16;
const GLINTS = 8;
const SPARKS = 16;
const RINGS = 3;
const UP = new Vector3(0, 1, 0);
const INK = new Color('#2a2440');
const WATER = new Color('#4cc9f0');
/** The water's grid, across and front to back. */
const SEG_X = 28;
const SEG_Y = 20;

const v3 = (p: Pt3, out = new Vector3()) => out.set(p.x, p.y, p.z);

/** Puts a unit-high cylinder between two points. */
function span(mesh: Mesh, a: Vector3, b: Vector3) {
  const len = a.distanceTo(b);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, Math.max(0.01, len), 1);
  if (len > 1e-4) mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
}

/** A grassy bank the scene sits on, with a strip of darker earth along the front. */
function buildBank(track: Track) {
  const g = new Group();
  const grass = new Mesh(
    track(new BoxGeometry(220, 1.2, 56)),
    track(new MeshStandardMaterial({ color: '#2f6b55', roughness: 0.95, flatShading: true })),
  );
  grass.position.copy(world(196, FISH_FLOOR + 0.6, 2));
  const earth = new Mesh(
    track(new BoxGeometry(220, 1.3, 4)),
    track(new MeshStandardMaterial({ color: '#4b4466', roughness: 0.95 })),
  );
  earth.position.copy(world(196, FISH_FLOOR + 0.6, 29));
  g.add(grass, earth);
  return g;
}

/** The upturned wooden crate Pip sits on: slats and a darker top. */
function buildCrate(track: Track) {
  const crate = new Group();
  crate.name = 'crate';
  const wood = track(
    new MeshStandardMaterial({ color: '#b0774c', roughness: 0.85, flatShading: true }),
  );
  const dark = track(new MeshStandardMaterial({ color: '#8a5a3a', roughness: 0.9 }));
  const { w, h, d } = CRATE;
  const box = new Mesh(track(new BoxGeometry(w, h, d)), wood);
  box.position.y = h / 2;
  crate.add(box);
  // Slats across the front, and the gaps between them.
  for (let i = 0; i < 3; i++) {
    const gap = new Mesh(track(new BoxGeometry(w + 0.2, 0.8, d + 0.2)), dark);
    gap.position.y = 3 + i * 5;
    crate.add(gap);
  }
  crate.position.copy(world(PIP_X - 2, FISH_FLOOR, PIP_Z - 6));
  crate.rotation.y = PIP_TURN;
  return crate;
}

/**
 * The pond: a paper frame, the user's page, and a sheet of water over it that
 * the scene moves every frame. Tipped toward the viewer like the plan says.
 */
function buildPond(ctx: PilotContext) {
  const { track } = ctx;
  const { w, d, tilt } = POND_3D;
  const pond = new Group();
  pond.name = 'pond';
  pond.position.copy(world(POND_3D.x, POND_3D.y, POND_3D.z));
  pond.rotation.x = -(Math.PI / 2 - tilt);
  const frame = new Mesh(
    track(new BoxGeometry(w + 6, d + 6, 1.2)),
    track(new MeshStandardMaterial({ color: '#e9e4f6', roughness: 0.9 })),
  );
  frame.position.z = -1;
  // A muddy, mossy bank round the paper, so it reads as a pond in the grass.
  const bank = new Mesh(
    track(new BoxGeometry(w + 18, d + 14, 1.4)),
    track(new MeshStandardMaterial({ color: '#3f5a4a', roughness: 1, flatShading: true })),
  );
  bank.position.z = -1.8;
  pond.add(bank);
  const page = new Mesh(
    track(new PlaneGeometry(w, d)),
    track(
      new MeshStandardMaterial({
        map: pageTexture(ctx.thumbs[0] || undefined, track, ctx.accent),
        roughness: 0.8,
      }),
    ),
  );
  page.name = 'pond-page';
  // The water: a fine grid tinted sky blue, see-through so the page shows.
  const waterGeo = track(new PlaneGeometry(w, d, SEG_X, SEG_Y));
  const waterMat = track(
    new MeshStandardMaterial({
      color: WATER.clone().lerp(new Color('#1f7a8c'), 0.35).lerp(ctx.accent, 0.12),
      transparent: true,
      opacity: 0.58,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    }),
  );
  const water = new Mesh(waterGeo, waterMat);
  water.name = 'pond-water';
  water.position.z = 0.8;
  water.renderOrder = 2;
  // Pebbles along the front edge.
  const stone = track(
    new MeshStandardMaterial({ color: '#8f88b0', roughness: 0.8, flatShading: true }),
  );
  for (let i = 0; i < 9; i++) {
    const pebble = new Mesh(track(new IcosahedronGeometry(1.6 + hash(i + 3) * 1.6, 0)), stone);
    pebble.position.set(-w / 2 + 4 + (i * (w - 8)) / 8, -d / 2 - 4, 0.4);
    pebble.scale.set(1.3, 1, 0.7);
    pond.add(pebble);
  }
  // And a few up each side.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const pebble = new Mesh(track(new IcosahedronGeometry(1.3 + hash(i + 13) * 1.4, 0)), stone);
    pebble.position.set(side * (w / 2 + 4.5), -d / 2 + 8 + Math.floor(i / 2) * 14, 0.2);
    pebble.scale.set(1, 1.2, 0.7);
    pond.add(pebble);
  }
  pond.add(frame, page, water);
  return { pond, water, waterGeo, waterMat };
}

/** A clump of reeds with cattail heads, standing at the pond's back right. */
function buildReeds(track: Track) {
  const reeds = new Group();
  reeds.name = 'reeds';
  const green = track(new MeshStandardMaterial({ color: '#3a8f68', roughness: 0.8 }));
  const brown = track(new MeshStandardMaterial({ color: '#7a4e34', roughness: 0.9 }));
  const stems: Group[] = [];
  for (let i = 0; i < 6; i++) {
    const stem = new Group();
    const h = 26 + hash(i + 11) * 18;
    const blade = new Mesh(track(new CylinderGeometry(0.35, 0.6, h, 5)), green);
    blade.position.y = h / 2;
    stem.add(blade);
    if (i % 2 === 0) {
      const head = new Mesh(track(new CylinderGeometry(1.3, 1.3, 6, 6)), brown);
      head.position.y = h - 4;
      stem.add(head);
    }
    stem.position.set((i - 2.5) * 2.6, 0, (hash(i + 21) - 0.5) * 4);
    stem.rotation.z = (i - 2.5) * 0.08;
    reeds.add(stem);
    stems.push(stem);
  }
  const back = { x: POND_3D.x + POND_3D.w / 2 - 6, y: POND_3D.y - 14 };
  reeds.position.copy(world(back.x, back.y, -26));
  return { reeds, stems };
}

/** A lily pad with a notch and a small flower, floating on the water. */
function buildLily(track: Track, accent: Color) {
  const lily = new Group();
  lily.name = 'lily-pad';
  const pad = new Mesh(
    track(new CircleGeometry(6, 16, 0.35, Math.PI * 2 - 0.7)),
    track(
      new MeshStandardMaterial({
        color: '#3ddc97',
        roughness: 0.6,
        side: DoubleSide,
        flatShading: true,
      }),
    ),
  );
  const flower = new Mesh(
    track(new ConeGeometry(1.8, 2.4, 6)),
    track(
      new MeshStandardMaterial({
        color: accent.clone().lerp(new Color('#ff6b8b'), 0.6),
        roughness: 0.6,
        flatShading: true,
      }),
    ),
  );
  flower.rotation.x = Math.PI / 2;
  flower.position.z = 1;
  lily.add(pad, flower);
  return lily;
}

/** The tin bucket: open tin body, accent band, rim, wire handle, water inside and a counter on the front. */
function buildBucket(ctx: PilotContext) {
  const { track } = ctx;
  const { r, h } = BUCKET_3D;
  const bucket = new Group();
  bucket.name = 'bucket';
  bucket.position.copy(world(BUCKET_3D.x, FISH_FLOOR, BUCKET_3D.z));
  const tin = track(
    new MeshStandardMaterial({
      color: '#d9d4ef',
      roughness: 0.35,
      metalness: 0.5,
      side: DoubleSide,
      flatShading: true,
    }),
  );
  const body = new Mesh(track(new CylinderGeometry(r, r * 0.82, h, 18, 1, true)), tin);
  body.position.y = h / 2;
  const floor = new Mesh(track(new CircleGeometry(r * 0.82, 18)), tin);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.4;
  const band = new Mesh(
    track(new CylinderGeometry(r * 0.97 + 0.25, r * 0.93 + 0.25, 3.4, 18, 1, true)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5, side: DoubleSide })),
  );
  band.position.y = h - 5;
  const rim = new Mesh(track(new TorusGeometry(r, 0.6, 5, 20)), tin);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h;
  const water = new Mesh(
    track(new CircleGeometry(r * 0.9, 18)),
    track(
      new MeshStandardMaterial({
        color: WATER.clone().lerp(INK, 0.25),
        roughness: 0.15,
        metalness: 0.2,
      }),
    ),
  );
  water.name = 'bucket-water';
  water.rotation.x = -Math.PI / 2;
  water.position.y = h - 5;
  const handle = new Mesh(
    track(new TorusGeometry(r, 0.35, 4, 18, Math.PI)),
    track(new MeshStandardMaterial({ color: '#6c6590', metalness: 0.4, roughness: 0.4 })),
  );
  handle.position.y = h;
  handle.rotation.y = 0.15;
  // The counter: a little label on the front with the number of cards in the bucket.
  const { tex, g } = canvasTexture(track, 64, 48, () => {});
  let shown = -1;
  const label = new Mesh(
    track(new PlaneGeometry(7, 5.2)),
    track(new MeshBasicMaterial({ map: tex, transparent: true })),
  );
  label.name = 'bucket-count';
  label.position.set(0, 5.6, r * 0.88 + 0.3);
  label.rotation.x = -0.1;
  const count = (num: number) => {
    if (!g || num === shown) return;
    shown = num;
    g.clearRect(0, 0, 64, 48);
    g.fillStyle = '#fbf9ff';
    g.beginPath();
    g.roundRect(2, 2, 60, 44, 10);
    g.fill();
    g.fillStyle = `#${INK.getHexString()}`;
    g.font = '800 34px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(num), 32, 26);
    tex.needsUpdate = true;
  };
  count(0);
  bucket.add(body, floor, band, rim, water, handle, label);
  return { bucket, water, handle, label, count };
}

/** A caught card: a white border with the real picture on its front, hanging from its top middle. */
function buildCard(ctx: PilotContext, url: string | undefined) {
  const { track } = ctx;
  const { w, h, t } = CARD_3D;
  const pivot = new Group();
  const back = new Mesh(
    track(new BoxGeometry(w, h, t)),
    track(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })),
  );
  back.position.y = -h / 2;
  const photo = new Mesh(
    track(new PlaneGeometry(w - 2.4, h - 2.4)),
    track(
      new MeshStandardMaterial({
        map: photoTexture(track, url, ctx.accent, 96, 78),
        roughness: 0.5,
      }),
    ),
  );
  photo.position.set(0, -h / 2, t / 2 + 0.05);
  // A wet sheen while it is fresh out of the water.
  const wetMat = track(
    new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }),
  );
  const wet = new Mesh(track(new PlaneGeometry(w - 2.4, h - 2.4)), wetMat);
  wet.position.set(0, -h / 2, t / 2 + 0.1);
  pivot.add(back, photo, wet);
  return { pivot, wetMat };
}

/**
 * The fishing rod, laid along +y from the paw: cork handle and butt behind
 * the paw, a tapering blank with accent wraps and guides out to the tip, and
 * a baitcasting reel on top of the handle with a crank Pip's left paw turns.
 */
function buildRod(ctx: PilotContext) {
  const { track } = ctx;
  const rod = new Group();
  rod.name = 'rod';
  const cork = track(
    new MeshStandardMaterial({ color: '#c9a27a', roughness: 0.9, flatShading: true }),
  );
  const blankMat = track(new MeshStandardMaterial({ color: '#3b3358', roughness: 0.4 }));
  const wrapMat = track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5 }));
  const metal = track(
    new MeshStandardMaterial({ color: '#c9c4de', metalness: 0.6, roughness: 0.3 }),
  );
  const handle = new Mesh(track(new CylinderGeometry(1.3, 1.5, BUTT + 4, 8)), cork);
  handle.position.y = -BUTT / 2 + 2;
  const cap = new Mesh(track(new SphereGeometry(1.6, 8, 6)), blankMat);
  cap.position.y = -BUTT;
  const blank = new Mesh(track(new CylinderGeometry(0.32, 0.9, ROD_LEN - 4, 6)), blankMat);
  blank.position.y = 4 + (ROD_LEN - 4) / 2;
  rod.add(handle, cap, blank);
  // Guides along the blank, each with a little accent wrap.
  [0.25, 0.45, 0.62, 0.78, 0.9, 0.99].forEach((at, i) => {
    const y = 4 + (ROD_LEN - 4) * at;
    const wrap = new Mesh(
      track(new CylinderGeometry(0.95 - i * 0.1, 0.95 - i * 0.1, 1.4, 6)),
      wrapMat,
    );
    wrap.position.y = y;
    const ring = new Mesh(track(new TorusGeometry(1.1 - i * 0.12, 0.18, 4, 8)), metal);
    ring.position.set(1.6 - i * 0.15, y, 0);
    ring.rotation.y = Math.PI / 2;
    rod.add(wrap, ring);
  });
  const tip = new Object3D();
  tip.position.y = ROD_LEN;
  tip.name = 'rod-tip';
  // The reel: a foot, a spool with line on it and a crank on its side.
  const reel = new Group();
  reel.name = 'reel';
  // A baitcaster: it sits on top of the handle, crank on the side facing Pip.
  reel.position.set(-2.6, REEL_AT, 0);
  const foot = new Mesh(track(new BoxGeometry(2.4, 1.2, 1.2)), metal);
  foot.position.x = 1.6;
  const spool = new Mesh(track(new CylinderGeometry(2.6, 2.6, 2.2, 14)), metal);
  spool.rotation.z = Math.PI / 2;
  const line = new Mesh(
    track(new CylinderGeometry(2, 2, 2.3, 14)),
    track(new MeshStandardMaterial({ color: '#f5f5ff', roughness: 0.6 })),
  );
  line.rotation.z = Math.PI / 2;
  const crank = new Group();
  crank.name = 'crank';
  crank.position.x = 1.4;
  const arm = new Mesh(track(new BoxGeometry(0.5, 0.6, 3.2)), metal);
  arm.position.z = -1.4;
  const knob = new Mesh(track(new CylinderGeometry(0.7, 0.7, 1.6, 8)), wrapMat);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(0.9, 0, -2.8);
  const knobAt = new Object3D();
  knobAt.name = 'crank-knob';
  knobAt.position.set(1.4, 0, -2.8);
  crank.add(arm, knob, knobAt);
  reel.add(foot, spool, line, crank);
  rod.add(tip, reel);
  return { rod, tip, crank, knobAt };
}

/** A fisher's bucket hat for Pip: soft crown, wide floppy brim, accent band and a fly pinned to it. */
function buildHat(ctx: PilotContext) {
  const { track } = ctx;
  const hat = new Group();
  hat.name = 'bucket-hat';
  const cloth = track(
    new MeshStandardMaterial({
      color: new Color('#d8c79e').lerp(ctx.accent, 0.12),
      roughness: 0.95,
      flatShading: true,
      side: DoubleSide,
    }),
  );
  const crown = new Mesh(track(new CylinderGeometry(8.6, 10.6, 7, 12)), cloth);
  crown.position.y = 3.4;
  const top = new Mesh(
    track(new SphereGeometry(8.6, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2)),
    cloth,
  );
  top.scale.y = 0.25;
  top.position.y = 6.9;
  const brim = new Mesh(track(new CylinderGeometry(11, 15, 2, 14, 1, true)), cloth);
  brim.position.y = -0.6;
  const band = new Mesh(
    track(new CylinderGeometry(10.1, 10.5, 1.6, 12, 1, true)),
    track(new MeshStandardMaterial({ color: ctx.accent.clone().lerp(INK, 0.3), roughness: 0.8 })),
  );
  band.position.y = 1.2;
  // The fly: a coral body with a little feather tuft.
  const fly = new Group();
  const flyBody = new Mesh(
    track(new ConeGeometry(0.8, 2.6, 5)),
    track(new MeshStandardMaterial({ color: '#ff6b8b', roughness: 0.6, flatShading: true })),
  );
  flyBody.rotation.z = Math.PI / 2;
  const feather = new Mesh(
    track(new ConeGeometry(1.1, 2.4, 4)),
    track(new MeshStandardMaterial({ color: '#ffc857', roughness: 0.7, flatShading: true })),
  );
  feather.position.set(-1.6, 0.6, 0);
  feather.rotation.z = -Math.PI / 2 - 0.5;
  fly.add(flyBody, feather);
  fly.position.set(6.4, 1.4, 7.6);
  fly.rotation.y = 0.7;
  hat.add(crown, top, brim, band, fly);
  hat.position.set(0, 24.6, -0.4);
  hat.rotation.x = -0.1;
  return hat;
}

/** The float: red cap, white belly and a short stick, riding on the line. */
function buildFloat(track: Track) {
  const float = new Group();
  float.name = 'float';
  const red = new Mesh(
    track(new SphereGeometry(2.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)),
    track(new MeshStandardMaterial({ color: '#ff6b8b', roughness: 0.4 })),
  );
  const white = new Mesh(
    track(new SphereGeometry(2.2, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    track(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })),
  );
  const stick = new Mesh(
    track(new CylinderGeometry(0.3, 0.3, 3, 5)),
    track(new MeshStandardMaterial({ color: '#2a2440' })),
  );
  stick.position.y = 3;
  float.add(red, white, stick);
  return float;
}

/** Builds the Extract images scene's 3D cast and returns its per-frame update. */
export function fishingPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const n = catchCount(ctx.slices);
  const pictures = ctx.thumbs.slice(1).filter(Boolean);
  const picture = (i: number) => (pictures.length > 0 ? pictures[i % pictures.length] : undefined);

  ctx.scene.add(buildBank(track));
  ctx.scene.add(buildCrate(track));
  const pond = buildPond(ctx);
  ctx.scene.add(pond.pond);
  const reeds = buildReeds(track);
  ctx.scene.add(reeds.reeds);
  const lily = buildLily(track, ctx.accent);
  pond.pond.add(lily);
  const bucket = buildBucket(ctx);
  ctx.scene.add(bucket.bucket);
  const rod = buildRod(ctx);
  ctx.scene.add(rod.rod);
  const float = buildFloat(track);
  ctx.scene.add(float);
  const lineMat = track(
    new MeshBasicMaterial({ color: '#f5f5ff', transparent: true, opacity: 0.85 }),
  );
  const lineGeo = track(new CylinderGeometry(0.22, 0.22, 1, 4, 1, true));
  const lineA = new Mesh(lineGeo, lineMat);
  lineA.name = 'fishing-line';
  const lineB = new Mesh(lineGeo, lineMat);
  ctx.scene.add(lineA, lineB);
  const hook = new Mesh(
    track(new TorusGeometry(1.1, 0.25, 4, 8, Math.PI * 1.4)),
    track(new MeshStandardMaterial({ color: '#c9c4de', metalness: 0.6, roughness: 0.3 })),
  );
  hook.name = 'hook';
  ctx.scene.add(hook);

  const cardCount = Math.min(n, MAX_CARDS);
  const cards = Array.from({ length: cardCount }, (_, i) => {
    const card = buildCard(ctx, picture(i));
    card.pivot.name = `card-${i}`;
    card.pivot.visible = false;
    ctx.scene.add(card.pivot);
    return card;
  });
  // Bucket cards ease into their slots; one eased spot per card mesh.
  const eased = cards.map(() => ({ x: 0, y: 0, z: 0, lean: 0, set: false }));

  // Rings round the float, sitting just on the water.
  const ringMat = (i: number) =>
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
        name: `ring-${i}`,
      }),
    );
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const ring = new Mesh(track(new RingGeometry(2.4, 3, 20)), ringMat(i));
    ring.position.z = 1.4;
    pond.pond.add(ring);
    return ring;
  });
  const floatLocal = pond.pond.worldToLocal((pond.pond.updateMatrixWorld(true), v3(FLOAT_AT)));

  const drips = buildPoints(DRIPS, 2.2, new Color('#bfefff'), track, true);
  ctx.scene.add(drips.points);
  const dripFrom = Array.from({ length: DRIPS }, () => new Vector3());
  const dripPhase = new Array<number>(DRIPS).fill(1);
  const splash = buildPoints(SPLASH, 2.6, new Color('#dff7ff'), track, true);
  splash.points.visible = false;
  ctx.scene.add(splash.points);
  const glints = buildPoints(GLINTS, 3.2, new Color('#ffffff'), track, true);
  ctx.scene.add(glints.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, PIP_TURN, 0);
  ctx.scene.add(fox.root);
  fox.head.add(buildHat(ctx));

  const water = pond.waterGeo.attributes.position as BufferAttribute;
  const target = new Vector3();
  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const tipW = new Vector3();
  const hookW = new Vector3();
  const floatW = new Vector3();
  const below = new Vector3();
  const aim = new Vector3();
  const parkQ = new Quaternion();
  const workQ = new Quaternion();
  const parkAim = v3(ROD_PARK.aim);
  const parkPos = v3(ROD_PARK.butt).addScaledVector(parkAim, BUTT);
  parkQ.setFromUnitVectors(UP, parkAim);
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let lastCaught = 0;
  let lastStep = '';
  let landedAt = -10;
  /** Splash bursts: where and when (t), on the pond or in the bucket. */
  let splashAt = new Vector3();
  let splashT = -10;
  /** Ripples on the water: local spot, start time, strength. */
  const ripples: { x: number; y: number; t: number; amp: number }[] = [];
  const ripple = (t: number, amp: number) => {
    ripples.push({ x: floatLocal.x, y: floatLocal.y, t, amp });
    if (ripples.length > 4) ripples.shift();
  };

  return {
    update(progress, t, dt) {
      const plan = catchPlan(progress, n);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = fishFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // A replay or a jump back empties the bucket.
      if (plan.caught < lastCaught) eased.forEach((e) => (e.set = false));
      if (plan.caught > lastCaught) {
        landedAt = t;
        splashT = t;
        splashAt = world(BUCKET_3D.x, FISH_FLOOR - BUCKET_3D.h + 5, BUCKET_3D.z);
      }
      lastCaught = plan.caught;
      // The plop of the cast, the bite and the strike all ring the water.
      if (plan.step !== lastStep) {
        if (plan.step === 'wait') ripple(t, 0.9);
        if (plan.step === 'bite' || plan.step === 'strike') {
          ripple(t, 1.4);
          splashT = t;
          splashAt = v3(FLOAT_AT);
        }
        lastStep = plan.step;
      }

      // Pip sits on the crate; a hop off it in the cheer.
      fox.root.position.copy(world(PIP_X, FISH_FLOOR - beats.hop * 7 * beats.cheer, PIP_Z));
      aliveness(fox, t, 0, 0);
      // Sitting: legs stick out over the crate's edge and swing a little.
      const kick = finale ? 0 : Math.sin(t * 2.2) * 0.16;
      fox.legL.rotation.x = -1.35 + kick;
      fox.legR.rotation.x = -1.35 - kick;
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw holds the rod where the plan says; the rod points along the plan's aim.
      aim.set(plan.aim.x, plan.aim.y, plan.aim.z);
      holdAt(fox, 'R', target.set(plan.paw.x, plan.paw.y, plan.paw.z), aim);
      const paw = pawWorld(fox, 'R', tmp);
      const park = finale ? beats.park : 0;
      workQ.setFromUnitVectors(UP, aim);
      rod.rod.position.copy(paw).lerp(parkPos, park);
      rod.rod.quaternion.copy(workQ).slerp(parkQ, park);
      rod.crank.rotation.x = plan.crank;
      rod.rod.updateMatrixWorld(true);
      // Left paw on the reel's crank knob, turning with it.
      const knob = rod.knobAt.getWorldPosition(tmp2);
      fox.body.worldToLocal(knob);
      holdAt(fox, 'L', knob, tmp.set(0.2, -1, 0.3).normalize());

      // In the finale the paws let go of the rod: back to the last working pose, then the cheer.
      if (finale && from) {
        mixPose(fox, snapshot(fox), from, 1);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);

      // The hook: cast out, under the water, rising, dangling or lowered into the bucket.
      rod.tip.getWorldPosition(tipW);
      below.copy(tipW).y -= DANGLE;
      const shown = Math.min(SHOW_IN_BUCKET, plan.caught + 1);
      const slot = bucketSlot(shown - 1, shown);
      const k = plan.hook.k;
      switch (plan.hook.mode) {
        case 'cast': {
          const start = plan.index === 0 ? below : v3(slot.at, tmp);
          hookW.copy(start).lerp(v3(HOOK_DOWN, tmp2), k);
          hookW.y += Math.sin(k * Math.PI) * 24;
          break;
        }
        case 'water':
          hookW.copy(v3(HOOK_DOWN, tmp));
          break;
        case 'rise':
          hookW.copy(v3(HOOK_DOWN, tmp)).lerp(below, k);
          hookW.x += Math.sin(t * 5) * 1.2 * k;
          break;
        case 'dangle':
          hookW.copy(below);
          // The card lags behind the swing, then settles.
          hookW.x += Math.sin(k * Math.PI) * 7;
          hookW.z += Math.sin(t * 4) * 0.6;
          break;
        case 'lower':
          hookW.copy(below).lerp(v3(slot.at, tmp), k);
          break;
      }

      // The float: on the water while waiting, riding the line above the hook otherwise.
      const onWater = plan.hook.mode === 'water';
      if (onWater) {
        floatW.copy(v3(FLOAT_AT, tmp));
        floatW.y += Math.sin(t * 3.4) * 0.5 + plan.nibble * -1.2 - plan.dip * 4;
      } else {
        floatW.copy(tipW).sub(hookW).normalize().multiplyScalar(8).add(hookW);
      }
      float.position.copy(floatW);
      float.rotation.z = onWater ? Math.sin(t * 2.6) * 0.15 + plan.nibble * 0.4 : 0;
      const busy = !finale;
      float.visible = busy && !(onWater && plan.dip > 0.95);
      lineA.visible = busy;
      lineB.visible = busy;
      hook.visible = busy;
      if (busy) {
        span(lineA, tipW, onWater ? floatW : hookW);
        span(lineB, onWater ? floatW : hookW, hookW);
        lineB.visible = onWater;
        hook.position.copy(hookW);
        hook.rotation.set(0, 0, Math.PI * 0.8);
      }

      // Cards: one on the hook, the newest few standing in the bucket.
      const first = Math.max(0, plan.caught - SHOW_IN_BUCKET);
      const inBucket = plan.caught - first;
      cards.forEach((c) => (c.pivot.visible = false));
      for (let i = first; i < plan.caught; i++) {
        const c = cards[i % cardCount];
        const e = eased[i % cardCount];
        if (!c || !e) continue;
        const s = bucketSlot(i - first, inBucket);
        if (!e.set) Object.assign(e, { ...s.at, lean: s.lean, set: true });
        e.x = follow(e.x, s.at.x, 10, dt);
        e.y = follow(e.y, s.at.y, 10, dt);
        e.z = follow(e.z, s.at.z, 10, dt);
        e.lean = follow(e.lean, s.lean, 10, dt);
        c.pivot.visible = true;
        c.pivot.position.set(e.x, e.y, e.z);
        c.pivot.rotation.set(0, 0, e.lean);
        c.wetMat.opacity =
          Math.max(0, 0.35 - (t - landedAt) * 0.2) * (i === plan.caught - 1 ? 1 : 0);
      }
      const onHook = plan.card && !finale ? cards[plan.index % cardCount] : undefined;
      if (onHook) {
        onHook.pivot.visible = true;
        onHook.pivot.position.copy(hookW);
        onHook.pivot.rotation.set(0, Math.sin(t * 2) * 0.3, Math.sin(t * 3) * 0.08);
        onHook.wetMat.opacity = 0.35;
        const e = eased[plan.index % cardCount];
        if (e) {
          // It drops into the bucket from where the line left it.
          Object.assign(e, { ...slot.at, lean: slot.lean, set: true });
        }
      }

      // Drips fall from the card while it is out of the water.
      const dripping = !!onHook && (plan.hook.mode !== 'rise' || k > 0.25);
      drips.points.visible = dripping;
      if (dripping) {
        for (let i = 0; i < DRIPS; i++) {
          const ph = (t * 1.6 + hash(i + 2)) % 1;
          if (ph < (dripPhase[i] ?? 1)) {
            dripFrom[i]?.set(
              hookW.x + (hash(i + 7 + Math.floor(t)) - 0.5) * CARD_3D.w,
              hookW.y - CARD_3D.h,
              hookW.z + 0.5,
            );
          }
          dripPhase[i] = ph;
          const o = dripFrom[i] ?? hookW;
          drips.set(i, o.x, o.y - ph * ph * 26, o.z);
        }
        drips.mat.opacity = 0.9;
        drips.done();
      }

      // Splash bursts at the float or in the bucket.
      const sAge = t - splashT;
      splash.points.visible = sAge >= 0 && sAge < 0.7;
      if (splash.points.visible) {
        for (let i = 0; i < SPLASH; i++) {
          const a = hash(i + 31) * Math.PI * 2;
          const sp = 10 + hash(i + 37) * 16;
          splash.set(
            i,
            splashAt.x + Math.cos(a) * sp * sAge,
            splashAt.y + (18 + hash(i + 41) * 16) * sAge - 60 * sAge * sAge,
            splashAt.z + Math.sin(a) * sp * sAge * 0.6,
          );
        }
        splash.mat.opacity = 1 - sAge / 0.7;
        splash.done();
      }

      // The water: soft waves plus rings from the float.
      for (let i = 0; i < water.count; i++) {
        const x = water.getX(i);
        const y = water.getY(i);
        let z = Math.sin(x * 0.18 + t * 1.3) * 0.35 + Math.sin(y * 0.22 - t * 1.1 + x * 0.05) * 0.3;
        for (const r of ripples) {
          const age = t - r.t;
          if (age < 0 || age > 2.4) continue;
          const d = Math.hypot(x - r.x, y - r.y);
          const front = age * 22;
          z +=
            Math.sin((d - front) * 0.6) *
            Math.exp(-((d - front) ** 2) / 40) *
            r.amp *
            (1 - age / 2.4);
        }
        // A steady small stir round the float while it bobs.
        if (onWater) {
          const d = Math.hypot(x - floatLocal.x, y - floatLocal.y);
          z += Math.sin(d * 0.8 - t * 5) * Math.exp(-d / 6) * (0.3 + plan.nibble * 0.6 + plan.dip);
        }
        water.setZ(i, z);
      }
      water.needsUpdate = true;
      pond.waterGeo.computeVertexNormals();

      // Rings round the float while it bobs.
      rings.forEach((ring, i) => {
        const cycle = (((t * 0.6 + i / RINGS) % 1) + 1) % 1;
        ring.position.set(floatLocal.x, floatLocal.y, 1.4);
        ring.scale.setScalar(0.6 + cycle * 3.4);
        (ring.material as MeshBasicMaterial).opacity = onWater ? 0.6 * (1 - cycle) : 0;
      });

      // The lily pad drifts slowly round the left side; reeds sway.
      const drift = t * 0.12;
      lily.position.set(
        -POND_3D.w * 0.28 + Math.sin(drift) * 6,
        POND_3D.d * 0.12 + Math.cos(drift) * 4,
        1.6,
      );
      lily.rotation.z = drift * 0.6;
      reeds.stems.forEach((stem, i) => {
        stem.rotation.z = (i - 2.5) * 0.08 + Math.sin(t * 1.4 + i * 0.7) * 0.05;
      });

      // Glints twinkle on the water.
      for (let i = 0; i < GLINTS; i++) {
        const u = hash(i + 50) * 1.6 - 0.8;
        const v = hash(i + 60) * 1.6 - 0.8;
        tmp.set((u * POND_3D.w) / 2, (v * POND_3D.d) / 2, 1.8);
        pond.pond.localToWorld(tmp);
        const tw = Math.max(0, Math.sin(t * 2 + i * 1.9));
        glints.set(i, tmp.x, tmp.y + tw * 0.3, tmp.z);
      }
      glints.mat.opacity = 0.55 + Math.sin(t * 1.7) * 0.25;
      glints.done();

      // The bucket: counter, the water slops and the handle swings when a card lands.
      const since = t - landedAt;
      const slop = since >= 0 && since < 1.2 ? Math.exp(-since * 3) * Math.sin(since * 14) : 0;
      bucket.count(plan.caught);
      bucket.water.rotation.set(-Math.PI / 2 + slop * 0.12, slop * 0.1, 0);
      bucket.handle.rotation.x = slop * 0.3;
      bucket.label.scale.setScalar(1 + Math.max(0, slop) * 0.25);

      // Pip watches the float, then the card, then the bucket.
      const look =
        finale && beats.cheer > 0
          ? null
          : plan.step === 'drop' || finale
            ? { x: BUCKET_3D.x, y: FISH_FLOOR - BUCKET_3D.h }
            : onWater || plan.step === 'cast'
              ? { x: FLOAT_AT.x, y: -FLOAT_AT.y }
              : { x: hookW.x, y: -hookW.y };
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.35, -(look.y - 110) / 110)),
          Math.max(-0.4, Math.min(0.6, (look.x - PIP_X) / 140 - 0.25)),
          0,
        );
      } else {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      }
      if (plan.step === 'bite') fox.eyes.scale.y = 1.25;
      const perk = finale ? 0.18 : plan.step === 'bite' || plan.step === 'strike' ? 0.16 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Finale sparkles over the bucket.
      sparks.points.visible = finale && finaleFor > 0.3;
      if (sparks.points.visible) {
        const s = finaleFor - 0.3;
        for (let i = 0; i < SPARKS; i++) {
          const rise = ((s * 0.45 + hash(i + 70)) % 1) * 20;
          sparks.set(
            i,
            BUCKET_3D.x + (hash(i + 80) - 0.5) * 30,
            -(FISH_FLOOR - BUCKET_3D.h) + rise,
            BUCKET_3D.z + 4 + (hash(i + 90) - 0.5) * 8,
          );
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.4);
        sparks.done();
      }
    },
  };
}
