/*
 * Remove EXIF scene in 3D. The user's photo stands on an easel with two
 * luggage tags hanging off it (date taken, camera); a paper shredder with a
 * see-through bin stands on the other side. Pip, up on a crate between them,
 * holds the coral location tag dangling from its left paw (it pings like a
 * map pin) and a long litter grabber in its right. For each tag, as real
 * progress gets there, Pip shuffles over, reaches out, closes the grabber's
 * jaws on the tag's hole, unhooks it, swings it over the slot and lowers it
 * in; the cutter rollers spin, the shredder buzzes, paper dust puffs out of
 * the slot and strips in the tag's colour drop into the bin and pile up. The
 * little screen counts down the details left. The location tag goes last:
 * Pip holds it out and takes it from its own paw with the grabber. Finale:
 * the screen shows a tick, the grabber comes down, Pip brings a pair of
 * sunglasses round from behind its back and puts them on, a glint runs
 * across the lenses, the photo's frame turns the tool colour and Pip cheers
 * with a hop among sparkles. The numbers live in shredderPlan.ts.
 */
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash, photoTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BIN,
  CRATE_3D,
  FLOOR_Y,
  GRABBER_MAX,
  GRABBER_MIN,
  HEAD,
  HEAD_DEPTH,
  HOOKS_3D,
  MOUTH,
  PHOTO_3D,
  SHRED_HOME,
  SHRED_SCALE as S,
  SHRED_Z,
  SLOT,
  TAG,
  TAGS,
  activeTrip,
  drawnIn,
  grabberGrip,
  jawsAt,
  jawsTarget,
  safe,
  shredFinale,
  shreddedAt,
  standAt,
  tripAt,
  type TagKind,
} from './shredderPlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
/** Each tag's colour, as in the flat scene. */
const TAG_COLOUR: Record<TagKind, string> = {
  date: '#ffc857',
  camera: '#4cc9f0',
  location: '#ff6b8b',
};
/** Canvas pixels per scene unit for the tags and the photo. */
const PX = 6;
/** Strips each tag is cut into. */
const STRIPS = 9;
const DUST = 16;
const SPARKS = 16;
const RINGS = 3;
/** The bin's depth, a little less than the head's. */
const BIN_DEPTH = HEAD_DEPTH - 4;
/** Where the tags hang in front of the easel's ledge. */
const TAG_Z = PHOTO_3D.z + 2.6;
/**
 * The location tag in Pip's left paw: low by its side, then held right out
 * to the side at arm's length for the grabber (body space).
 */
const LOC_IDLE = new Vector3(-9, 14, 9);
const LOC_OUT = new Vector3(-19.5, 20, 6);
/** Behind Pip's back, where the sunglasses come from, and up by the face where the paw lifts them. */
const BEHIND = new Vector3(-9, 16, -8);
const BY_FACE = new Vector3(-5, 30, 10);
/** Where the sunglasses sit when worn, in the head's space. */
const WORN = new Vector3(0, 18.3, 9.6);
/** Where the grabber's jaws come to rest in the finale, against the crate (scene units). */
const PARK = { x: 150, y: 148, z: 22 };
const DOWN = new Vector3(0, -1, 0);

/** A tag on its string: the card in its colour, a reinforced hole and an icon for what it holds. */
function tagTexture(track: Track, kind: TagKind) {
  const w = (TAG.w + 2) * PX;
  const h = TAG.h * PX;
  const cx = w / 2;
  const colour = TAG_COLOUR[kind];
  return canvasTexture(track, w, h, (g) => {
    const X = (x: number) => cx + x * PX;
    const Y = (y: number) => y * PX;
    g.strokeStyle = '#1b1633';
    g.lineWidth = 0.7 * PX;
    g.beginPath();
    g.moveTo(cx, 0);
    g.lineTo(cx, Y(TAG.string + 0.5));
    g.stroke();
    const card = () => {
      g.beginPath();
      g.moveTo(X(-7), Y(8));
      g.lineTo(X(-4), Y(5));
      g.lineTo(X(4), Y(5));
      g.lineTo(X(7), Y(8));
      g.lineTo(X(7), Y(24));
      g.quadraticCurveTo(X(7), Y(24.8), X(6), Y(24.8));
      g.lineTo(X(-6), Y(24.8));
      g.quadraticCurveTo(X(-7), Y(24.8), X(-7), Y(24));
      g.closePath();
    };
    card();
    g.fillStyle = colour;
    g.fill();
    g.lineWidth = 0.5 * PX;
    g.stroke();
    // A white ring round the hole, and the hole itself.
    g.fillStyle = '#fbf9ff';
    g.beginPath();
    g.arc(cx, Y(TAG.hole), 1.3 * PX, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#1b1633';
    g.beginPath();
    g.arc(cx, Y(TAG.hole), 0.5 * PX, 0, Math.PI * 2);
    g.fill();
    // The icon: a map pin, a calendar or a camera.
    g.save();
    g.translate(cx, Y(16.5));
    g.scale(PX, PX);
    g.fillStyle = '#1b1633';
    if (kind === 'location') {
      g.beginPath();
      g.arc(0, -1.6, 3.4, Math.PI, 0);
      g.quadraticCurveTo(3.4, 1.2, 0, 4.6);
      g.quadraticCurveTo(-3.4, 1.2, -3.4, -1.6);
      g.fill();
      g.fillStyle = colour;
      g.beginPath();
      g.arc(0, -1.6, 1.3, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'date') {
      g.fillRect(-4, -3.5, 8, 7.5);
      g.fillRect(-2.6, -5, 1.2, 2.6);
      g.fillRect(1.4, -5, 1.2, 2.6);
      g.fillStyle = colour;
      g.fillRect(-3, -1, 6, 4);
      g.fillStyle = '#1b1633';
      g.fillRect(-2, 0, 1, 1);
      g.fillRect(0.5, 1.5, 1, 1);
    } else {
      g.fillRect(-4.5, -3, 9, 6.5);
      g.fillRect(-1.8, -4.4, 3.6, 2);
      g.fillStyle = colour;
      g.beginPath();
      g.arc(0, 0.3, 2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // A few lines of tiny "writing" under the icon.
    g.fillStyle = 'rgba(27,22,51,0.45)';
    g.fillRect(X(-4.5), Y(21.6), 9 * PX, 0.6 * PX);
    g.fillRect(X(-4.5), Y(23), 6 * PX, 0.6 * PX);
  }).tex;
}

/**
 * A tag as a flat card hanging from its origin (the top of its string), that
 * can be cut short from the bottom: the shredder's slot hides everything
 * below it, so as the cutters pull the tag down only the part above shows.
 */
function buildTag(track: Track, kind: TagKind) {
  const geo = track(new PlaneGeometry(TAG.w + 2, TAG.h));
  geo.translate(0, -TAG.h / 2, 0);
  const mat = track(
    new MeshStandardMaterial({
      map: tagTexture(track, kind),
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.8,
      side: DoubleSide,
    }),
  );
  const group = new Group();
  group.name = `tag-${kind}`;
  group.add(new Mesh(geo, mat));
  const pos = geo.attributes.position as BufferAttribute;
  const uv = geo.attributes.uv as BufferAttribute;
  let shown = TAG.h;
  return {
    group,
    /** Shows only the top `len` scene units of the tag. */
    crop(len: number) {
      const l = Math.min(TAG.h, Math.max(0.01, len));
      if (Math.abs(l - shown) < 1e-3) return;
      shown = l;
      // Vertices 2 and 3 are the bottom corners of a one-segment plane.
      for (const i of [2, 3]) {
        pos.setY(i, -l);
        uv.setY(i, 1 - l / TAG.h);
      }
      pos.needsUpdate = true;
      uv.needsUpdate = true;
      geo.computeBoundingSphere();
    },
  };
}

/**
 * A telescopic litter grabber, held by its pistol grip and pointing down out
 * of the paw like every prop (see pip3d/tools). `length` draws the inner pole
 * out (model units, handle to jaws), and the two jaws at the end turn about
 * their hinge, so `open` (0 shut to 1 wide) works them.
 */
function buildGrabber(accent: Color, track: Track) {
  const flat = (color: Color | string, extra = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...extra }));
  const steel = flat('#cfcae0', { roughness: 0.3, metalness: 0.25 });
  const grip = flat(accent.clone().lerp(INK, 0.25));
  const pad = flat(accent.clone().lerp(PAPER, 0.1));
  const group = new Group();
  group.name = 'grabber';
  const handle = new Mesh(track(new BoxGeometry(1.8, 5, 2.2)), grip);
  handle.position.set(0, 0.6, 0);
  const trigger = new Mesh(track(new BoxGeometry(0.7, 2.2, 1.2)), grip);
  trigger.position.set(0, -1.2, 1.5);
  trigger.rotation.x = 0.3;
  // The outer tube is fixed; the thinner inner one slides out of it.
  const outerLong = GRABBER_MIN / S - 6;
  const outer = new Mesh(track(new CylinderGeometry(0.8, 0.8, outerLong, 6)), steel);
  outer.position.y = -2 - outerLong / 2;
  const lock = new Mesh(track(new CylinderGeometry(1.15, 1.15, 1.2, 6)), grip);
  lock.position.y = -2 - outerLong;
  const innerGeo = track(new CylinderGeometry(0.55, 0.55, 1, 6));
  innerGeo.translate(0, -0.5, 0);
  const inner = new Mesh(innerGeo, steel);
  inner.position.y = -2 - outerLong + 1;
  const head = new Group();
  const collar = new Mesh(track(new CylinderGeometry(1.3, 1, 2, 6)), grip);
  collar.position.y = 0.2;
  head.add(collar);
  group.add(handle, trigger, outer, lock, inner, head);
  const halves = [-1, 1].map((side) => {
    const half = new Group();
    const finger = new Mesh(track(new BoxGeometry(0.8, 3.4, 2)), steel);
    finger.position.set(side * 1.1, -1.5, 0);
    finger.rotation.z = side * 0.28;
    const rubber = new Mesh(track(new SphereGeometry(1.25, 8, 6)), pad);
    rubber.position.set(side * 0.75, -2.9, 0);
    rubber.scale.set(0.65, 1, 1.1);
    half.add(finger, rubber);
    head.add(half);
    return { half, side };
  });
  const tip = new Object3D();
  tip.name = 'grabber-jaws';
  group.add(tip);
  const tool: Tool = { group, tip };
  const setLength = (long: number) => {
    head.position.y = -(long - 3.2);
    tip.position.y = -long;
    inner.scale.y = Math.max(0.1, long - 3.2 + inner.position.y);
  };
  setLength(GRABBER_MAX / S);
  return {
    tool,
    setLength,
    open(k: number) {
      const a = 0.02 + 0.5 * Math.min(1, Math.max(0, k));
      for (const { half, side } of halves) half.rotation.z = side * a;
    },
  };
}

/** Dark round sunglasses with a glint that can run across the lenses. */
function buildSunglasses(track: Track) {
  const frame = track(
    new MeshStandardMaterial({ color: '#1b1033', roughness: 0.3, metalness: 0.3 }),
  );
  const lensMat = track(
    new MeshStandardMaterial({
      color: '#2a1f4d',
      emissive: new Color('#3b2a7a'),
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.4,
    }),
  );
  const shine = track(
    new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }),
  );
  const group = new Group();
  group.name = 'sunglasses';
  for (const side of [-1, 1]) {
    const lens = new Mesh(track(new SphereGeometry(3.2, 14, 8)), lensMat);
    lens.scale.set(1.1, 0.9, 0.25);
    lens.position.set(side * 6.4, 0, 0);
    lens.rotation.y = -side * 0.33;
    const rim = new Mesh(track(new TorusGeometry(3.3, 0.45, 5, 14)), frame);
    rim.scale.set(1.08, 0.88, 1);
    rim.position.copy(lens.position);
    rim.rotation.copy(lens.rotation);
    const arm = new Mesh(track(new BoxGeometry(0.5, 0.5, 8)), frame);
    arm.position.set(side * 9.6, 0.6, -4);
    group.add(lens, rim, arm);
  }
  const bridge = new Mesh(track(new BoxGeometry(3.4, 0.7, 0.6)), frame);
  bridge.position.set(0, 0.8, 1.2);
  group.add(bridge);
  const glint = new Mesh(track(new BoxGeometry(0.7, 5.5, 0.2)), shine);
  glint.name = 'sunglasses-glint';
  glint.rotation.z = -0.5;
  glint.position.z = 1;
  glint.visible = false;
  group.add(glint);
  group.visible = false;
  return { group, glint };
}

/** A rod between two points, for the easel's legs. */
function rod(track: Track, a: Vector3, b: Vector3, r: number, mat: Material) {
  const len = a.distanceTo(b);
  const mesh = new Mesh(track(new CylinderGeometry(r, r, len, 6)), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

/** The shredder's little screen: details left in coral, then a mint tick. */
function screenTexture(track: Track) {
  const made = canvasTexture(track, 64, 36, () => {});
  let shown = '';
  return {
    tex: made.tex,
    show(text: string, done: boolean) {
      const g = made.g;
      if (!g || text === shown) return;
      shown = text;
      g.fillStyle = '#1b1633';
      g.fillRect(0, 0, 64, 36);
      g.fillStyle = done ? '#3ddc97' : '#ff6b8b';
      g.font = '800 26px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 32, 20);
      made.tex.needsUpdate = true;
    },
  };
}

/** Builds the Remove EXIF scene's 3D cast and returns its per-frame update. */
export function shredderPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const flat = (color: Color | string, extra = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra }));

  // The floor everything stands on.
  const floor = new Mesh(track(new BoxGeometry(270, 4, 70)), flat('#4b4466'));
  floor.position.set(155, -(FLOOR_Y + 2), -8);
  const lip = new Mesh(track(new BoxGeometry(270, 1.2, 0.6)), flat('#6c6590'));
  lip.position.set(155, -(FLOOR_Y + 0.6), 27.4);
  ctx.scene.add(floor, lip);

  // The shredder: head, slot, cutters and screen, over a see-through bin.
  const shredder = new Group();
  shredder.name = 'shredder';
  ctx.scene.add(shredder);
  const body = flat('#eeeaf8');
  const shade = flat('#cdc6e4');
  const head = new Mesh(track(new BoxGeometry(HEAD.w, HEAD.h, HEAD_DEPTH)), body);
  head.position.set(HEAD.x + HEAD.w / 2, -(HEAD.y + HEAD.h / 2), 0);
  const side = new Mesh(track(new BoxGeometry(8, HEAD.h + 0.2, HEAD_DEPTH + 0.2)), shade);
  side.position.set(HEAD.x + HEAD.w - 4, -(HEAD.y + HEAD.h / 2), 0);
  const slot = new Mesh(track(new BoxGeometry(SLOT.w, 0.3, 3.6)), flat(INK));
  slot.position.set(SLOT.cx, -HEAD.y + 0.05, 0);
  shredder.add(head, side, slot);
  // Two ridged cutter rollers peeping out of the slot; they spin while a tag goes in.
  const rollers = [-1, 1].map((s) => {
    const roller = new Mesh(
      track(new CylinderGeometry(1.2, 1.2, SLOT.w - 3, 7)),
      flat('#9b94bd', { roughness: 0.35, metalness: 0.3 }),
    );
    roller.rotation.z = Math.PI / 2;
    const spin = new Group();
    spin.position.set(SLOT.cx, -HEAD.y - 0.7, s * 1.05);
    spin.add(roller);
    shredder.add(spin);
    return { spin, s };
  });
  const screen = screenTexture(track);
  const face = new Mesh(
    track(new PlaneGeometry(14, 8)),
    track(new MeshStandardMaterial({ map: screen.tex, roughness: 0.4 })),
  );
  face.position.set(HEAD.x + 44, -(HEAD.y + 10.5), HEAD_DEPTH / 2 + 0.05);
  const ledMat = track(
    new MeshStandardMaterial({ color: '#b3acd0', emissive: new Color('#000000'), roughness: 0.3 }),
  );
  const led = new Mesh(track(new SphereGeometry(1.4, 10, 8)), ledMat);
  led.position.set(HEAD.x + 28, -(HEAD.y + 10.5), HEAD_DEPTH / 2 + 0.2);
  const button = new Mesh(track(new CylinderGeometry(1.6, 1.6, 1, 10)), flat('#8d86ad'));
  button.rotation.x = Math.PI / 2;
  button.position.set(HEAD.x + 16, -(HEAD.y + 10.5), HEAD_DEPTH / 2 + 0.3);
  shredder.add(face, led, button);
  // The bin: a dark back wall to show the strips against, then glass round the front.
  const binMid = new Vector3(BIN.x + BIN.w / 2, -(BIN.y + BIN.h / 2), 0);
  const back = new Mesh(track(new BoxGeometry(BIN.w, BIN.h, 0.6)), flat('#2a2347'));
  back.position.copy(binMid).setZ(-BIN_DEPTH / 2);
  const base = new Mesh(track(new BoxGeometry(BIN.w, 1.2, BIN_DEPTH)), flat('#2a2347'));
  base.position.set(binMid.x, -(FLOOR_Y - 0.6), 0);
  const glass = new Mesh(
    track(new BoxGeometry(BIN.w, BIN.h, BIN_DEPTH)),
    track(
      new MeshStandardMaterial({
        color: '#dcd6f5',
        transparent: true,
        opacity: 0.18,
        roughness: 0.05,
        depthWrite: false,
      }),
    ),
  );
  glass.position.copy(binMid);
  glass.renderOrder = 3;
  const glare = new Mesh(
    track(new PlaneGeometry(1.6, BIN.h - 12)),
    track(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })),
  );
  glare.position.set(BIN.x + 7, binMid.y + 2, BIN_DEPTH / 2 + 0.1);
  glare.renderOrder = 3;
  shredder.add(back, base, glass, glare);

  // Strips in each tag's colour that fall into the bin as its tag is cut.
  const stripGeo = track(new BoxGeometry(1.6, 8, 0.35));
  const strips = TAGS.flatMap((tag, i) => {
    const mat = flat(TAG_COLOUR[tag.kind], { side: DoubleSide });
    return Array.from({ length: STRIPS }, (_, j) => {
      const mesh = new Mesh(stripGeo, mat);
      mesh.name = `strip-${tag.kind}-${j}`;
      mesh.visible = false;
      shredder.add(mesh);
      const h = (n: number) => hash(i * 31 + j * 7 + n);
      return {
        mesh,
        i,
        j,
        born: -1,
        fromX: MOUTH.x - 6 + j * 1.5,
        rest: {
          x: BIN.x + 5 + h(1) * (BIN.w - 10),
          y: FLOOR_Y - 5 - i * 4.2 - h(2) * 2.2,
          z: (h(3) - 0.5) * (BIN_DEPTH - 6),
          turn: (h(4) - 0.5) * 2.6 + Math.PI / 2,
        },
      };
    });
  });

  // The easel with the user's photo; its frame turns the tool colour in the finale.
  const easel = new Group();
  easel.name = 'easel';
  ctx.scene.add(easel);
  const legMat = flat('#8d86ad');
  const P = PHOTO_3D;
  // Legs behind the photo: two splayed ones and a prop leg further back.
  const topOf = world(P.x + P.w / 2, P.y - 8, P.z - 3);
  easel.add(
    rod(track, topOf, world(P.x + 2, FLOOR_Y, P.z - 1.5), 1, legMat),
    rod(track, topOf, world(P.x + P.w - 2, FLOOR_Y, P.z - 1.5), 1, legMat),
    rod(track, topOf, world(P.x + P.w / 2, FLOOR_Y, P.z - 22), 1, legMat),
  );
  const ledge = new Mesh(track(new BoxGeometry(P.w + 8, 2.4, 4)), legMat);
  ledge.position.copy(world(P.x + P.w / 2, P.y + P.h + 1.2, P.z));
  const frameMat = flat(PAPER.clone());
  const frame = new Mesh(track(new BoxGeometry(P.w, P.h, 1.4)), frameMat);
  frame.position.copy(world(P.x + P.w / 2, P.y + P.h / 2, P.z - 0.7));
  frame.name = 'photo-frame';
  const photo = new Mesh(
    track(new PlaneGeometry(P.w - 5, P.h - 5)),
    track(
      new MeshStandardMaterial({
        map: photoTexture(track, ctx.thumbs[0], ctx.accent, (P.w - 5) * PX, (P.h - 5) * PX),
        roughness: 0.6,
      }),
    ),
  );
  photo.name = 'photo';
  photo.position.copy(world(P.x + P.w / 2, P.y + P.h / 2, P.z + 0.05));
  easel.add(ledge, frame, photo);
  const brass = flat('#e0b24f', { metalness: 0.4, roughness: 0.35 });
  for (const hook of Object.values(HOOKS_3D)) {
    const eye = new Mesh(track(new TorusGeometry(0.9, 0.3, 4, 8)), brass);
    eye.position.copy(world(hook.x, hook.y, TAG_Z - 0.3));
    easel.add(eye);
  }

  // The tags, and the map-pin pings round the location tag.
  const tags = TAGS.map((t) => {
    const tag = buildTag(track, t.kind);
    ctx.scene.add(tag.group);
    return { ...tag, kind: t.kind, swing: 0, swingV: 0 };
  });
  const loc = tags[2];
  const ringMat = track(
    new MeshBasicMaterial({
      color: '#ffd2dc',
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const ringGeo = track(new TorusGeometry(3, 0.35, 4, 24));
  const pings = new Group();
  pings.name = 'location-pings';
  pings.position.set(0, -14.8, 1);
  const rings = Array.from({ length: RINGS }, () => {
    const ring = new Mesh(ringGeo, ringMat.clone());
    track(ring.material);
    pings.add(ring);
    return ring;
  });
  loc?.group.add(pings);

  // The crate Pip stands on, with an X brace across its front.
  const crateH = FLOOR_Y - CRATE_3D.top;
  const crateMat = flat('#c9a26b');
  const braceMat = flat('#a07c49');
  const crate = new Mesh(track(new BoxGeometry(CRATE_3D.w, crateH, CRATE_3D.d)), crateMat);
  crate.position.set(CRATE_3D.x + CRATE_3D.w / 2, -(CRATE_3D.top + crateH / 2), CRATE_3D.z);
  ctx.scene.add(crate);
  const diag = Math.hypot(CRATE_3D.w - 4, crateH - 4);
  for (const s of [-1, 1]) {
    const brace = new Mesh(track(new BoxGeometry(diag, 2, 0.6)), braceMat);
    brace.position.set(
      CRATE_3D.x + CRATE_3D.w / 2,
      -(CRATE_3D.top + crateH / 2),
      CRATE_3D.z + CRATE_3D.d / 2 + 0.3,
    );
    brace.rotation.z = s * Math.atan2(crateH - 4, CRATE_3D.w - 4);
    ctx.scene.add(brace);
  }

  // Paper dust out of the slot, and the finale's sparkles.
  const dust = buildPoints(DUST, 1.8, PAPER.clone(), track, false);
  dust.mat.blending = NormalBlending;
  ctx.scene.add(dust.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  // Pip, the grabber in its right paw, the sunglasses waiting behind its back.
  const fox: Fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripR.name = 'pip-paw-R';
  fox.gripL.name = 'pip-paw-L';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  const grabber = buildGrabber(ctx.accent, track);
  fox.gripR.add(grabber.tool.group);
  const shades = buildSunglasses(track);
  fox.head.add(shades.group);

  const target = new Vector3();
  const shoulder = new Vector3();
  const tipW = new Vector3();
  const pawW = new Vector3();
  const tmp = new Vector3();
  const facing = new Vector3();
  const turnQ = new Quaternion();
  const lastTip = new Vector3();
  let x = SHRED_HOME;
  let turn = 0;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let tipV = 0;

  return {
    update(progress, t, dt) {
      const p = safe(progress);
      const finale = p >= 1;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = shredFinale(Math.max(0, finaleFor));
      if (!finale) from = null;
      const trip = activeTrip(p);
      const shredded = shreddedAt(p);
      const locTrip = tripAt(p, 2);
      const locHeld =
        !finale &&
        (locTrip.step === 'wait' ||
          locTrip.step === 'reach' ||
          (locTrip.step === 'grab' && locTrip.k < 0.5));

      // Shuffle along the crate toward the tag being fetched, then back.
      const goal = finale ? SHRED_HOME : standAt(p);
      const before = x;
      x = follow(x, goal, 9, dt);
      x = Math.min(goal + 3, Math.max(goal - 3, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;

      // Where the jaws are headed decides which way Pip turns.
      const pickFrom = (): { x: number; y: number; z: number } => {
        const kind = trip ? TAGS[trip.i]?.kind : undefined;
        if (kind === 'date' || kind === 'camera') return { ...HOOKS_3D[kind], z: TAG_Z };
        fox.gripL.getWorldPosition(pawW);
        return { x: pawW.x, y: -pawW.y + 1.2, z: pawW.z };
      };
      const aimX = finale ? PARK.x : trip && trip.step !== 'feed' ? pickFrom().x : MOUTH.x;
      // Facing front to hold the location tag out, otherwise toward where the jaws go.
      const handing = trip?.i === 2 && (trip.step === 'reach' || trip.step === 'grab');
      const turnGoal = handing ? 0.1 : Math.max(-0.6, Math.min(0.6, ((aimX - x) / 50) * 0.6));
      turn = follow(turn, finale ? 0.2 * (1 - beats.cheer) : turnGoal, 5, dt);
      fox.root.position.copy(world(x, CRATE_3D.top - beats.hop * 7, SHRED_Z));
      fox.root.rotation.y = turn;
      aliveness(fox, t, walked, speed);
      fox.body.rotation.x = finale ? 0.06 * (1 - beats.cheer) : 0.1;
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Left paw: the location tag by its side, held out for the grabber, then the sunglasses.
      if (finale && beats.fetch > 0) {
        const k = beats.fetch;
        tmp.lerpVectors(BEHIND, BY_FACE, k);
        tmp.z += Math.sin(k * Math.PI) * 10;
        holdAt(fox, 'L', tmp, DOWN);
      } else {
        const out = locTrip.step === 'reach' ? locTrip.k : locTrip.step === 'grab' ? 1 : 0;
        tmp.lerpVectors(LOC_IDLE, LOC_OUT, out * out * (3 - 2 * out));
        if (!locHeld && locTrip.step !== 'grab') tmp.copy(LOC_IDLE).setY(13);
        holdAt(fox, 'L', tmp, DOWN);
      }
      fox.root.updateMatrixWorld(true);

      // Right paw: the grabber's jaws onto the tag, over to the slot and in; parked in the finale.
      fox.armR.getWorldPosition(shoulder);
      if (finale) {
        const k = beats.park;
        const restAt = jawsTarget(0.999, { x: 0, y: 0 });
        target.set(
          restAt.x + (PARK.x - restAt.x) * k,
          -(restAt.y + (PARK.y - restAt.y) * k),
          restAt.z + (PARK.z - restAt.z) * k,
        );
        grabber.open(0.15 + 0.3 * k);
      } else {
        const want = jawsTarget(p, pickFrom());
        world(want.x, want.y, want.z, target);
        grabber.open(jawsAt(p));
      }
      const grip = grabberGrip(shoulder, target);
      grabber.setLength(grip.long / S);
      grabber.tool.group.rotation.y = 0;
      reachWithTip(fox, 'R', grabber.tool, target, grip.aim);
      // Twist the grabber about its pole so the jaws open toward the viewer, not edge-on.
      fox.gripR.getWorldQuaternion(turnQ).invert();
      facing.set(0, 0, 1).applyQuaternion(turnQ);
      grabber.tool.group.rotation.y = Math.atan2(facing.x, facing.z);

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.25) mixPose(fox, from, work, finaleFor / 0.25);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          fox.gripR.quaternion.identity();
          fox.gripL.quaternion.identity();
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);
      grabber.tool.tip.getWorldPosition(tipW);
      const step = Math.max(dt, 1e-3);
      tipV = follow(tipV, (tipW.x - lastTip.x) / step, 12, dt);
      if (!Number.isFinite(tipV) || dt === 0) tipV = 0;
      lastTip.copy(tipW);

      // Pip watches the jaws, then beams at the viewer in its new shades.
      if (!finale || beats.cheer === 0) {
        const lookX = finale ? P.x + P.w / 2 : target.x;
        const lookY = finale ? P.y : -target.y;
        fox.head.rotation.set(
          Math.max(-0.4, Math.min(0.3, -(lookY - 70) / 110)),
          Math.max(-0.6, Math.min(0.6, (lookX - x) / 90)) - turn * 0.5,
          Math.sin(t * 2) * 0.03,
        );
      } else fox.head.rotation.set(-0.1, -0.15, Math.sin(t * 6) * 0.08);
      const perk = trip?.step === 'feed' ? 0.15 : finale ? 0.2 * beats.cheer : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;
      fox.root.updateMatrixWorld(true);

      // The sunglasses: from the paw up to the nose, then worn, with a glint.
      shades.group.visible = finale && beats.fetch > 0.02;
      if (shades.group.visible) {
        fox.gripL.getWorldPosition(pawW);
        fox.head.worldToLocal(pawW);
        const on = Math.min(1, Math.max(0, (finaleFor - 0.5) / 0.12));
        const w = on * on * (3 - 2 * on);
        shades.group.position.lerpVectors(pawW, WORN, w);
        shades.group.rotation.set(0.9 * (1 - w), 0.6 * (1 - w), 0.3 * (1 - w));
        shades.glint.visible = beats.glint > 0 && beats.glint < 1;
        shades.glint.position.x = -10 + 20 * beats.glint;
      }

      // The tags: hanging, held in the jaws, or being pulled into the slot.
      tags.forEach((tag, i) => {
        const tr = tripAt(p, i);
        const g = tag.group;
        g.visible = tr.step !== 'gone' && !finale;
        if (!g.visible) return;
        const held =
          tr.step === 'carry' || tr.step === 'lower' || (tr.step === 'grab' && tr.k >= 0.5);
        if (tr.step === 'feed') {
          const top = HEAD.y - TAG.h - 1 + drawnIn(p, i) * (TAG.h + 1);
          g.position.copy(world(MOUTH.x, top, 0));
          g.rotation.set(0, 0, 0);
          tag.crop(HEAD.y - top);
          tag.swing = 0;
          tag.swingV = 0;
          return;
        }
        tag.crop(TAG.h);
        if (held) {
          g.position.set(tipW.x, tipW.y + TAG.hole, tipW.z);
          // Swings from the jaws as they move, settling straight as it is lowered in.
          const s = Math.min(dt, 1 / 30);
          tag.swingV += (-tag.swing * 30 - tag.swingV * 3 - tipV * 0.02) * s;
          tag.swing += tag.swingV * s;
          if (tr.step === 'lower') tag.swing *= 1 - tr.k;
          g.rotation.set(0, 0, Math.max(-0.7, Math.min(0.7, tag.swing)));
          return;
        }
        if (tag.kind === 'location') {
          fox.gripL.getWorldPosition(pawW);
          g.position.set(pawW.x, pawW.y - 1.2, pawW.z + 0.6);
          g.rotation.set(0, 0, Math.sin(t * 2.2) * 0.14 + Math.sin(walked * 0.16) * 0.08);
        } else {
          const hook = HOOKS_3D[tag.kind];
          g.position.copy(world(hook.x, hook.y, TAG_Z));
          // A tag about to be fetched jiggles as the jaws close on it.
          const jiggle = tr.step === 'grab' ? Math.sin(t * 30) * 0.08 : 0;
          g.rotation.set(0, 0, Math.sin(t * 2.4 + i * 1.7) * 0.12 + jiggle);
        }
      });
      // The location tag pings like a map pin until it goes in.
      pings.visible = locTrip.step !== 'feed' && locTrip.step !== 'gone' && !finale;
      rings.forEach((ring, i) => {
        const k = (t * 0.7 + i / RINGS) % 1;
        ring.scale.setScalar(0.5 + k * 3);
        (ring.material as MeshBasicMaterial).opacity = 0.75 * (1 - k);
      });

      // The shredder buzzes while it cuts; the rollers spin and the strips fall into the bin.
      const cutting = trip?.step === 'feed';
      shredder.position.x = cutting ? Math.sin(t * 95) * 0.4 : 0;
      for (const r of rollers) r.spin.rotation.x += (cutting ? 16 : 0) * r.s * dt;
      ledMat.color.set(finale ? '#3ddc97' : cutting ? '#ff6b8b' : '#b3acd0');
      ledMat.emissive.set(finale ? '#1f7a52' : cutting ? '#a3324c' : '#000000');
      screen.show(finale ? '✓' : String(TAGS.length - shredded), finale);
      for (const s of strips) {
        const drawn = drawnIn(p, s.i);
        if (drawn < (s.j + 1) / (STRIPS + 1)) {
          s.born = -1;
          s.mesh.visible = false;
          continue;
        }
        if (s.born < 0) s.born = t;
        const k = Math.min(1, Math.max(0, (t - s.born) / 0.5));
        const fall = k * k;
        const startY = BIN.y + 4;
        s.mesh.visible = true;
        s.mesh.position.set(
          s.fromX + (s.rest.x - s.fromX) * k,
          -(startY + (s.rest.y - startY) * fall),
          s.rest.z * k,
        );
        s.mesh.rotation.set(0, Math.sin(t * 9 + s.j) * 0.6 * (1 - k), s.rest.turn * k);
      }

      // Paper dust puffs out of the slot while a tag goes in.
      dust.points.visible = cutting;
      if (cutting) {
        for (let i = 0; i < DUST; i++) {
          const k = (t * 1.6 + hash(i)) % 1;
          dust.set(
            i,
            MOUTH.x + (hash(i + 20) - 0.5) * 16 + Math.sin(t * 4 + i) * 1.5 * k,
            -HEAD.y + 1 + k * 14,
            (hash(i + 40) - 0.5) * 6 + k * 6,
          );
        }
        dust.mat.opacity = 0.8;
        dust.done();
      }

      // Finale: the clean photo's frame takes the tool colour and sparkles.
      const glow = finale ? Math.min(1, Math.max(0, (finaleFor - 0.3) / 0.4)) : 0;
      frameMat.color.lerpColors(PAPER, ctx.accent, glow);
      sparks.points.visible = finale && finaleFor > 0.4;
      if (sparks.points.visible) {
        const age = finaleFor - 0.4;
        const cx = P.x + P.w / 2;
        const cy = -(P.y + P.h / 2);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 40) * Math.PI * 2;
          const r = 8 + Math.min(1, age * 1.5) * (P.w * 0.4 + hash(i + 60) * 14);
          const rise = ((age * 0.45 + hash(i + 80)) % 1) * 10;
          sparks.set(i, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.75 + rise, P.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
