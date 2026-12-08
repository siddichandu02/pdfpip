/*
 * Watermark scene in 3D. Pip, in a folded paper painter's hat, works at an
 * easel with a paint roller on a telescopic pole in its right paw and a
 * little paint can swinging from its left. The user's pages wait in a stack
 * on the easel. For each page Pip dips the roller in a tray on a crate (the
 * paint ripples, the nap darkens as it soaks up colour), carries it up to
 * the top of the page and rolls down in overlapping strokes: the user's
 * watermark (their words, colour, angle and layout, or their picture)
 * appears above the roller, with a wet sheen along the fresh edge, drips
 * running ahead of it and specks flicking off the drum. The drum turns as
 * it rolls and the pole slides in and out of its sleeve. The finished page
 * flies over to a drying stand while Pip goes back for more paint. A clip
 * lamp on the easel lights the page with dust drifting in its glow.
 * Finale: the last page lands on the stand, the roller goes down to lean on
 * the crate, the stand sparkles and Pip cheers with a hop.
 * The numbers live in rollerPlan.ts.
 */
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type CanvasTexture,
} from 'three';
import { buildFox, FOREARM, UPPER_ARM, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type PaintMark, type Pilot, type PilotContext } from './pilot';
import {
  DRUM,
  EASEL,
  PAGE_3D,
  ROLL_FLOOR,
  ROLL_HOME,
  ROLL_SCALE as S,
  ROLL_TURN,
  ROLL_Z,
  STAND,
  TRAY,
  flightAt,
  gripPoint,
  onPage,
  onStand,
  pageAt,
  pageCount,
  paintShare,
  rollFinale,
  rollPlan,
  stackOff,
  standOff,
  trayPoint,
} from './rollerPlan';

/** Canvas pixels per scene unit on a page's face. */
const PX = 5;
/** How long a finished page keeps its wet shine, in seconds. */
const WET_FOR = 1.2;
const DRIPS = 3;
const SPECKS = 12;
const MOTES = 12;
const SPARKS = 16;
const PAPER = new Color('#fbf9ff');
const NAP = new Color('#ece6f6');
const UP = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
/** The flat scene's default paint when the user's colour cannot be read. */
const DEFAULT_PAINT = '#d6293a';
/** Where the right paw rests in front of the chest (body space) before it leans toward the drum. */
const REST_R = new Vector3(5, 14, 9);
/** Where the left paw holds the paint can (body space). */
const REST_L = new Vector3(-9, 13, 5);
/** How far from the shoulder the paw may go, as a share of the arm's length. */
const REACH = 0.85 * (UPPER_ARM + FOREARM) * S;
/** The pole's grip sleeve: from this far behind the paw to this far in front. */
const SLEEVE = { back: 5, front: 12 };
/** How far behind the drum's middle the frame's bend sits. */
const FORK = 6;
/** The clip lamp on the easel and its bulb. */
const BULB = { x: 242, y: 64, z: 14 };

/** Sparkles start once the last page has landed on the stand. */
const ROLL_FINALE_SPARK = 0.4;

const hex = (c: Color) => `#${c.getHexString()}`;

/** The user's mark colour as a three.js colour; reads "#rgb", "#rrggbb" and "rgb(r g b)" / "rgb(r, g, b)". */
export function paintColor(css: string | undefined, fallback: Color): Color {
  if (!css) return new Color(DEFAULT_PAINT);
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(css.trim());
  if (m) {
    return new Color().setRGB(
      Number(m[1]) / 255,
      Number(m[2]) / 255,
      Number(m[3]) / 255,
      SRGBColorSpace,
    );
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(css.trim())) return new Color(css.trim());
  return fallback.clone();
}

/** A thin cylinder that can be stretched between any two points each frame. */
function rod(radius: number, mat: MeshStandardMaterial, track: Track) {
  const mesh = new Mesh(track(new CylinderGeometry(radius, radius, 1, 6)), mat);
  const dir = new Vector3();
  return {
    mesh,
    between(a: Vector3, b: Vector3) {
      dir.subVectors(b, a);
      const len = dir.length();
      mesh.visible = len > 0.05;
      if (!mesh.visible) return;
      mesh.position.addVectors(a, b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
      mesh.scale.set(1, len, 1);
    },
  };
}

/**
 * Draws the watermark onto a page canvas the way the flat scene does: one
 * big mark in the middle, or ten small ones tiled, turned by the user's
 * angle, in their colour at 55% (or their picture).
 */
function drawMark(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  mark: PaintMark,
  color: string,
  picture: HTMLImageElement | null,
) {
  const angle = ((mark.angle ?? 45) * Math.PI) / 180;
  const spots = mark.tiled
    ? [
        [0.25, 0.18],
        [0.75, 0.18],
        [0.5, 0.4],
        [0, 0.4],
        [1, 0.4],
        [0.25, 0.62],
        [0.75, 0.62],
        [0.5, 0.84],
        [0, 0.84],
        [1, 0.84],
      ]
    : [[0.5, 0.5]];
  const size = mark.tiled ? 0.42 : 0.82;
  const text = mark.picture ? '' : mark.text?.trim() || 'DRAFT';
  // The flat page is 64 units wide with text up to 14 units tall.
  const font = Math.min((14 / 64) * w, (w * size * 1.6) / Math.max(text.length, 1));
  g.save();
  // A touch stronger than the flat 55%, so the mark reads on the smaller 3D page.
  g.globalAlpha = 0.68;
  g.fillStyle = color;
  g.font = `800 ${font}px "Bricolage Grotesque", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [sx = 0, sy = 0] of spots) {
    g.save();
    g.translate(sx * w, sy * h);
    g.rotate(-angle);
    if (mark.picture) {
      if (picture && picture.naturalWidth) {
        const bw = w * size;
        const bh = bw / 2;
        const k = Math.min(bw / picture.naturalWidth, bh / picture.naturalHeight);
        const pw = picture.naturalWidth * k;
        const ph = picture.naturalHeight * k;
        g.drawImage(picture, -pw / 2, -ph / 2, pw, ph);
      }
    } else {
      g.fillText(text, 0, 0);
    }
    g.restore();
  }
  g.restore();
}

/** One sheet of the shared pictures: the user's page, and the same page with the mark painted on. */
interface Sheets {
  bare: HTMLCanvasElement;
  marked: HTMLCanvasElement;
  version: number;
}

/** Draws both sheets: paper (or the user's page) and the painted copy. */
function drawSheets(
  sheets: Sheets,
  page: HTMLImageElement | null,
  picture: HTMLImageElement | null,
  mark: PaintMark,
  color: string,
  tint: string,
) {
  const { bare, marked } = sheets;
  const W = bare.width;
  const H = bare.height;
  const g = bare.getContext('2d');
  const m = marked.getContext('2d');
  if (!g || !m) return;
  g.fillStyle = '#fbf9ff';
  g.fillRect(0, 0, W, H);
  const x = 4 * PX;
  const y = 6 * PX;
  const w = W - 8 * PX;
  const h = H - 12 * PX;
  if (page && page.naturalWidth) {
    const k = Math.max(w / page.naturalWidth, h / page.naturalHeight);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(page, x, y, page.naturalWidth * k, page.naturalHeight * k);
    g.restore();
  } else {
    g.fillStyle = tint;
    for (let l = 0; l < 9; l++) g.fillRect(x + 6, y + 10 + l * 28, l === 8 ? w * 0.5 : w - 12, 9);
  }
  g.strokeStyle = 'rgba(27,22,51,0.22)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, W - 3, H - 3);
  m.clearRect(0, 0, W, H);
  m.drawImage(bare, 0, 0);
  drawMark(m, W, H, mark, color, picture);
  sheets.version++;
}

/**
 * One page: a thin box whose face shows the bare page with the painted copy
 * over the part the roller has passed, redrawn only when that changes.
 */
function buildPage(ctx: PilotContext, sheets: Sheets) {
  const { track } = ctx;
  const W = PAGE_3D.w * PX;
  const H = PAGE_3D.h * PX;
  const { tex, g } = canvasTexture(track, W, H, () => {});
  let drawn = '';

  /** `share`: how much of the page from the top is painted; `wet`: 0..1 shine along the fresh edge. */
  const paint = (share: number, wet: number) => {
    const key = `${share.toFixed(3)}:${wet.toFixed(2)}:${sheets.version}`;
    if (!g || key === drawn) return;
    drawn = key;
    const cut = Math.round(H * Math.min(1, Math.max(0, share)));
    g.drawImage(sheets.bare, 0, 0);
    if (cut > 0) g.drawImage(sheets.marked, 0, 0, W, cut, 0, 0, W, cut);
    if (cut > 0 && wet > 0) {
      // Fresh paint shines just above where the roller has got to.
      const band = Math.min(cut, 14 * PX);
      const grad = g.createLinearGradient(0, cut - band, 0, cut);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, `rgba(255,255,255,${0.32 * wet})`);
      g.fillStyle = grad;
      g.fillRect(0, cut - band, W, band);
    }
    tex.needsUpdate = true;
  };
  paint(0, 0);

  const edge = track(new MeshStandardMaterial({ color: '#e9e4f6', roughness: 0.9 }));
  const face = track(new MeshStandardMaterial({ map: tex as CanvasTexture, roughness: 0.75 }));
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

/** The floor and a paint-spattered drop cloth under the easel. */
function buildFloor(ctx: PilotContext, paint: Color) {
  const { track } = ctx;
  const group = new Group();
  const floor = new Mesh(
    track(new BoxGeometry(220, 3, 90)),
    track(new MeshStandardMaterial({ color: '#2c2547', roughness: 0.95 })),
  );
  floor.position.copy(world(190, ROLL_FLOOR + 1.5, 4));
  const { tex } = canvasTexture(track, 256, 96, (g) => {
    g.fillStyle = '#e6e0d2';
    g.fillRect(0, 0, 256, 96);
    g.strokeStyle = 'rgba(80,60,40,0.18)';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, 12 + i * 15);
      g.bezierCurveTo(80, 4 + i * 15, 170, 22 + i * 15, 256, 10 + i * 15);
      g.stroke();
    }
    const spots = [hex(paint), hex(ctx.accent), '#4cc9f0', '#ffc857'];
    for (let i = 0; i < 26; i++) {
      g.fillStyle = spots[i % spots.length] ?? '#ffc857';
      g.globalAlpha = 0.55;
      g.beginPath();
      g.arc(hash(i) * 256, hash(i + 40) * 96, 1.5 + hash(i + 80) * 4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  });
  const cloth = new Mesh(
    track(new PlaneGeometry(150, 62, 6, 2)),
    track(new MeshStandardMaterial({ map: tex, roughness: 1, side: DoubleSide })),
  );
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.copy(world(214, ROLL_FLOOR - 0.2, 12));
  // A couple of soft folds.
  const pos = cloth.geometry.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 0.12 + i) * 0.8);
    pos.needsUpdate = true;
  }
  group.add(floor, cloth);
  return group;
}

/** The easel: three legs, a ledge for the pages, a top bar with a clip lamp. */
function buildEasel(track: Track) {
  const group = new Group();
  group.name = 'easel';
  const wood = track(
    new MeshStandardMaterial({ color: '#a57f60', roughness: 0.8, flatShading: true }),
  );
  const leg = rod(1.5, wood, track);
  const legR = rod(1.5, wood, track);
  const back = rod(1.4, wood, track);
  const top = onPage(0, PAGE_3D.h / 2 + 6, -1.5);
  const foot = (x: number, z: number) => world(x, ROLL_FLOOR, z);
  const t = new Vector3(top.x, top.y, top.z);
  leg.between(new Vector3(top.x - 18, top.y, top.z), foot(EASEL.x - 30, EASEL.z + 10));
  legR.between(new Vector3(top.x + 18, top.y, top.z), foot(EASEL.x + 30, EASEL.z + 10));
  back.between(t, foot(EASEL.x, EASEL.z - 36));
  const ledge = new Mesh(track(new BoxGeometry(PAGE_3D.w + 14, 2.6, 7)), wood);
  const l = onPage(0, -PAGE_3D.h / 2 - 2.3, 1.5);
  ledge.position.set(l.x, l.y, l.z);
  ledge.rotation.x = -EASEL.lean;
  const bar = new Mesh(track(new BoxGeometry(PAGE_3D.w + 10, 3, 3)), wood);
  bar.position.copy(t);
  bar.rotation.x = -EASEL.lean;
  group.add(leg.mesh, legR.mesh, back.mesh, ledge, bar);
  return group;
}

/** A clip lamp on the easel's top bar, shining down onto the page, with a soft cone of light. */
function buildLamp(track: Track) {
  const group = new Group();
  group.name = 'clip-lamp';
  const metal = track(
    new MeshStandardMaterial({
      color: '#4cc9f0',
      roughness: 0.4,
      metalness: 0.3,
      flatShading: true,
    }),
  );
  const shade = new Mesh(
    track(new ConeGeometry(5.5, 7, 12, 1, true)),
    track(new MeshStandardMaterial({ color: '#4cc9f0', roughness: 0.5, side: DoubleSide })),
  );
  shade.position.copy(world(BULB.x + 2, BULB.y - 3, BULB.z - 2));
  shade.rotation.set(0.5, 0, -0.75);
  const clamp = new Mesh(track(new BoxGeometry(4, 5, 4)), metal);
  const top = onPage(PAGE_3D.w / 2 + 2, PAGE_3D.h / 2 + 6, -1.5);
  clamp.position.set(top.x, top.y, top.z);
  const neck = rod(0.7, metal, track);
  neck.between(new Vector3(top.x, top.y + 2, top.z), world(BULB.x + 4, BULB.y - 5, BULB.z - 3));
  const bulb = new Mesh(
    track(new SphereGeometry(2, 8, 6)),
    track(new MeshBasicMaterial({ color: '#fff4c9' })),
  );
  bulb.position.copy(world(BULB.x, BULB.y, BULB.z));
  const glow = new Mesh(
    track(new ConeGeometry(24, 56, 16, 1, true)),
    track(
      new MeshBasicMaterial({
        color: '#ffe3a3',
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  glow.position.copy(world(BULB.x - 18, BULB.y + 24, BULB.z + 2));
  glow.rotation.set(0.15, 0, -0.6);
  group.add(shade, clamp, neck.mesh, bulb, glow);
  return group;
}

/** The paint tray on a slatted crate, with the paint in it and a ring that spreads when the roller dips. */
function buildTray(ctx: PilotContext, paint: Color) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'paint-tray';
  const wood = track(
    new MeshStandardMaterial({ color: '#8a6a50', roughness: 0.85, flatShading: true }),
  );
  const crateTop = TRAY.top + 3.5;
  const crateH = ROLL_FLOOR - crateTop;
  for (let i = 0; i < 3; i++) {
    const slat = new Mesh(track(new BoxGeometry(TRAY.w - 2, crateH / 3 - 1.4, TRAY.d + 2)), wood);
    slat.position.copy(world(TRAY.x, crateTop + (crateH / 3) * (i + 0.5), TRAY.z));
    group.add(slat);
  }
  [-1, 1].forEach((s) => {
    const post = new Mesh(track(new BoxGeometry(3, crateH, TRAY.d + 3)), wood);
    post.position.copy(world(TRAY.x + s * (TRAY.w / 2 - 1.5), crateTop + crateH / 2, TRAY.z));
    group.add(post);
  });
  const plastic = track(
    new MeshStandardMaterial({ color: '#c9c4da', roughness: 0.45, metalness: 0.1 }),
  );
  const W = TRAY.w;
  const D = TRAY.d;
  const H = 5;
  const wall = (w: number, d: number, x: number, z: number) => {
    const m = new Mesh(track(new BoxGeometry(w, H, d)), plastic);
    m.position.copy(world(TRAY.x + x, TRAY.top + 1, TRAY.z + z));
    group.add(m);
  };
  wall(W, 1, 0, -D / 2);
  wall(W, 1, 0, D / 2);
  wall(1, D, -W / 2, 0);
  wall(1, D, W / 2, 0);
  const bottom = new Mesh(track(new BoxGeometry(W, 1, D)), plastic);
  bottom.position.copy(world(TRAY.x, TRAY.top + 3, TRAY.z));
  group.add(bottom);
  const paintMat = track(
    new MeshStandardMaterial({ color: paint, roughness: 0.18, metalness: 0.05 }),
  );
  const surface = new Mesh(track(new BoxGeometry(W - 2, 1, D - 2)), paintMat);
  surface.position.copy(world(TRAY.x, TRAY.top + 0.6, TRAY.z));
  surface.name = 'tray-paint';
  group.add(surface);
  const ring = new Mesh(
    track(new RingGeometry(2.5, 3.6, 20)),
    track(
      new MeshBasicMaterial({
        color: paint.clone().lerp(PAPER, 0.45),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.name = 'tray-ripple';
  group.add(ring);
  return { group, surface, ring };
}

/** The drying stand: a batten on the floor and a rail behind, where finished pages lean. */
function buildStand(track: Track) {
  const group = new Group();
  group.name = 'drying-stand';
  const wood = track(
    new MeshStandardMaterial({ color: '#9a7a5c', roughness: 0.8, flatShading: true }),
  );
  const batten = new Mesh(track(new BoxGeometry(PAGE_3D.w + 10, 2.4, 24)), wood);
  batten.position.copy(world(STAND.x, ROLL_FLOOR - 1.2, STAND.z + 8));
  const lip = new Mesh(track(new BoxGeometry(PAGE_3D.w + 10, 3, 1.6)), wood);
  lip.position.copy(world(STAND.x, ROLL_FLOOR - 3, STAND.z + 19));
  const top = onStand(0, PAGE_3D.h / 2 - 8, -1.2);
  const rail = new Mesh(track(new BoxGeometry(PAGE_3D.w + 8, 2.4, 2.4)), wood);
  rail.position.set(top.x, top.y, top.z);
  group.add(batten, lip, rail);
  [-1, 1].forEach((s) => {
    const post = rod(1.2, wood, track);
    post.between(
      new Vector3(top.x + s * (PAGE_3D.w / 2 + 3), top.y, top.z),
      world(STAND.x + s * (PAGE_3D.w / 2 + 3), ROLL_FLOOR, STAND.z - 6),
    );
    group.add(post.mesh);
  });
  return group;
}

/**
 * The roller: a striped nap drum on an axle, a bent wire frame, and a pole
 * in two parts, a grip sleeve in the paw and an inner rod that slides out to
 * the frame. Everything lives in the scene and is placed each frame.
 */
function buildRoller(ctx: PilotContext, paint: Color) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'roller';
  const steel = track(
    new MeshStandardMaterial({ color: '#d0cbe2', roughness: 0.35, metalness: 0.35 }),
  );
  const grip = track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.55 }));
  const sleeve = rod(1.5, grip, track);
  const inner = rod(0.8, steel, track);
  const bar = rod(0.55, steel, track);
  const arm = rod(0.55, steel, track);
  const axle = rod(0.5, steel, track);
  sleeve.mesh.name = 'roller-sleeve';
  inner.mesh.name = 'roller-pole';
  group.add(sleeve.mesh, inner.mesh, bar.mesh, arm.mesh, axle.mesh);
  // The nap: a soft stripe pattern, so the turning drum can be seen.
  const { tex } = canvasTexture(track, 64, 16, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 64, 16);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0)';
      g.fillRect(i * 8, 0, 8, 16);
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(0,0,0,0.1)';
      g.fillRect(hash(i) * 64, hash(i + 9) * 16, 1.5, 1.5);
    }
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  const napMat = track(new MeshStandardMaterial({ map: tex, color: NAP, roughness: 0.95 }));
  const geo = track(new CylinderGeometry(DRUM.r, DRUM.r, DRUM.w, 18, 1));
  geo.rotateZ(Math.PI / 2);
  const drum = new Mesh(geo, napMat);
  drum.name = 'roller-drum';
  const capMat = track(new MeshStandardMaterial({ color: '#3b3358', roughness: 0.6 }));
  [-1, 1].forEach((s) => {
    const cap = new Mesh(track(new CylinderGeometry(DRUM.r * 0.7, DRUM.r * 0.7, 0.8, 10)), capMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = s * (DRUM.w / 2 + 0.4);
    drum.add(cap);
  });
  group.add(drum);
  const wet = paint.clone().lerp(NAP, 0.12);

  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const e = new Vector3();
  const back = new Vector3();
  const dir = new Vector3();
  let lastY = 0;
  let spin = 0;
  return {
    group,
    drum,
    /** Places the roller: drum centre, the paw holding the pole, and how loaded the nap is. */
    place(at: Vector3, paw: Vector3, load: number) {
      // Turn the drum by how far it moved over the surface.
      spin += (at.y - lastY + (at.z - drum.position.z) * 0.3) / DRUM.r;
      lastY = at.y;
      drum.position.copy(at);
      drum.rotation.x = spin;
      napMat.color.copy(NAP).lerp(wet, load);
      // The frame bends back from the drum toward the paw, across to the drum's left end.
      back.subVectors(paw, at);
      back.addScaledVector(X, -back.dot(X));
      if (back.lengthSq() < 1e-6) back.set(0, 0, 1);
      back.normalize();
      const half = DRUM.w / 2 + 1.6;
      c.copy(at).addScaledVector(back, FORK);
      b.copy(c).addScaledVector(X, -half);
      a.copy(at).addScaledVector(X, -half);
      axle.between(a, e.copy(at).addScaledVector(X, half));
      arm.between(b, a);
      bar.between(c, b);
      // Pole: the sleeve round the paw, the inner rod out to the bend.
      dir.subVectors(c, paw);
      const reach = dir.length();
      dir.divideScalar(Math.max(reach, 1e-6));
      const front = Math.min(SLEEVE.front, reach);
      sleeve.between(
        a.copy(paw).addScaledVector(dir, -SLEEVE.back),
        b.copy(paw).addScaledVector(dir, front),
      );
      inner.between(b, c);
    },
  };
}

/** Pip's folded paper painter's hat: a little tent of newspaper with a band in the accent. */
function buildHat(fox: Fox, ctx: PilotContext) {
  const { track } = ctx;
  const { tex } = canvasTexture(track, 64, 32, (g) => {
    g.fillStyle = '#f1ede4';
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = 'rgba(40,30,60,0.28)';
    for (let i = 0; i < 5; i++) g.fillRect(6, 5 + i * 5, i === 0 ? 30 : 52, 2);
  });
  const paper = track(
    new MeshStandardMaterial({ map: tex, roughness: 0.85, flatShading: true, side: DoubleSide }),
  );
  const shape = new Shape();
  shape.moveTo(-8.5, 0);
  shape.lineTo(8.5, 0);
  shape.lineTo(0, 9);
  shape.closePath();
  const tent = new Mesh(
    track(new ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false })),
    paper,
  );
  tent.position.z = -4.5;
  const band = new Mesh(
    track(new BoxGeometry(18, 2.4, 10)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.7, flatShading: true })),
  );
  band.position.y = 0.8;
  const hat = new Group();
  hat.add(tent, band);
  hat.position.set(0, 26.6, -0.5);
  hat.rotation.set(0, 0, -0.14);
  hat.name = 'painter-hat';
  fox.head.add(hat);
  return hat;
}

/** A small paint can hanging from its wire handle, for the left paw; it swings as Pip moves. */
function buildCan(ctx: PilotContext, paint: Color) {
  const { track } = ctx;
  const pivot = new Group();
  pivot.name = 'paint-can';
  const tin = track(
    new MeshStandardMaterial({ color: '#c7c2dc', roughness: 0.35, metalness: 0.55 }),
  );
  const body = new Mesh(track(new CylinderGeometry(2.6, 2.6, 4.4, 14)), tin);
  body.position.y = -5.6;
  const label = new Mesh(
    track(new CylinderGeometry(2.65, 2.65, 2, 14, 1, true)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.6 })),
  );
  label.position.y = -5.6;
  const top = new Mesh(
    track(new CylinderGeometry(2.3, 2.3, 0.3, 14)),
    track(new MeshStandardMaterial({ color: paint, roughness: 0.2 })),
  );
  top.position.y = -3.3;
  const drip = new Mesh(
    track(new BoxGeometry(0.8, 1.6, 0.4)),
    track(new MeshStandardMaterial({ color: paint, roughness: 0.2 })),
  );
  drip.position.set(0, -4.2, 2.6);
  const bail = new Mesh(track(new TorusGeometry(2.7, 0.18, 4, 12, Math.PI)), tin);
  bail.position.y = -3.3;
  pivot.add(body, label, top, drip, bail);
  return pivot;
}

/** Builds the Watermark scene's 3D cast and returns its per-frame update. */
export function rollerPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const n = pageCount(ctx.slices);
  const mark = ctx.mark ?? {};
  const paint = mark.picture ? ctx.accent.clone() : paintColor(mark.color, ctx.accent);
  const paintCss = mark.color && !mark.picture ? mark.color : hex(paint);

  ctx.scene.add(buildFloor(ctx, paint));
  ctx.scene.add(buildEasel(track));
  ctx.scene.add(buildLamp(track));
  ctx.scene.add(buildStand(track));
  const tray = buildTray(ctx, paint);
  ctx.scene.add(tray.group);
  const warm = new Color('#ffcf8a');
  const light = new PointLight(warm, 700, 150, 1.6);
  light.position.copy(world(BULB.x - 8, BULB.y + 10, BULB.z + 12));
  ctx.scene.add(light);

  // The pages: two shared pictures (bare and painted), each page its own face.
  const W = PAGE_3D.w * PX;
  const H = PAGE_3D.h * PX;
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const sheets: Sheets = { bare: sheet(), marked: sheet(), version: 0 };
  const tint = hex(ctx.accent.clone().lerp(PAPER, 0.6));
  const images = {
    page: null as HTMLImageElement | null,
    picture: null as HTMLImageElement | null,
  };
  const redraw = () => drawSheets(sheets, images.page, images.picture, mark, paintCss, tint);
  redraw();
  const load = (url: string | undefined, key: 'page' | 'picture') => {
    if (!url) return;
    const im = new Image();
    im.onload = () => {
      images[key] = im;
      redraw();
    };
    im.src = url;
  };
  load(ctx.thumbs[0], 'page');
  load(mark.picture, 'picture');
  const pages = Array.from({ length: n }, (_, i) => {
    const page = buildPage(ctx, sheets);
    page.mesh.name = `roller-page-${i}`;
    ctx.scene.add(page.mesh);
    return page;
  });
  const easelQ = new Quaternion().setFromAxisAngle(X, -EASEL.lean);
  const standQ = new Quaternion().setFromAxisAngle(X, -STAND.lean);
  const spinQ = new Quaternion();
  const Z = new Vector3(0, 0, 1);

  const roller = buildRoller(ctx, paint);
  ctx.scene.add(roller.group);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, ROLL_TURN, 0);
  ctx.scene.add(fox.root);
  buildHat(fox, ctx);
  const can = buildCan(ctx, paint);
  fox.gripL.add(can);

  // Drips running down the page ahead of the roller, specks flicking off it, dust in the lamp light.
  const dripMat = track(new MeshStandardMaterial({ color: paint, roughness: 0.15 }));
  const drips = Array.from({ length: DRIPS }, (_, i) => {
    const d = new Mesh(track(new SphereGeometry(0.9, 6, 5)), dripMat);
    d.scale.set(1, 1.6, 0.6);
    d.name = `roller-drip-${i}`;
    d.visible = false;
    ctx.scene.add(d);
    return d;
  });
  const specks = buildPoints(SPECKS, 1.8, paint, track, false);
  specks.points.visible = false;
  ctx.scene.add(specks.points);
  const motes = buildPoints(MOTES, 2.2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const drum = new Vector3();
  const shoulder = new Vector3();
  const rest = new Vector3();
  const paw = new Vector3();
  const aim = new Vector3();
  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const park = new Vector3();
  let x = ROLL_HOME;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let lastPainted = 0;
  let lastPaw = 0;
  let pawSpeed = 0;
  let swing = 0;
  let swingV = 0;
  let wasDip = false;
  let dipAt = -10;
  let lastDrumY = 0;
  const doneAt = new Array<number>(n).fill(-10);
  // Where each drip starts on the page (x) and when (share of the roll).
  const dripPlan = Array.from({ length: DRIPS }, (_, i) => ({
    x: (hash(i + 5) - 0.5) * (PAGE_3D.w - 10),
    at: 0.12 + i * 0.27,
  }));

  return {
    update(progress, t, dt) {
      const plan = rollPlan(progress, n);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = rollFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // A finished page: note when, so its paint shines for a moment (a replay clears them).
      if (plan.painted < lastPainted) doneAt.fill(-10);
      for (let i = lastPainted; i < plan.painted; i++) doneAt[i] = t;
      lastPainted = plan.painted;

      // Pip shuffles toward the tray on a dip.
      const goal = finale ? ROLL_HOME : plan.standX;
      const before = x;
      x = follow(x, goal, 8, dt);
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, ROLL_FLOOR - beats.hop * 6 * beats.cheer, ROLL_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // The drum: on the plan's point, or in the finale going down to lean on the crate.
      drum.set(plan.drum.x, plan.drum.y, plan.drum.z);
      if (finale) {
        const lastLow = onPage(0, -PAGE_3D.h / 2 + DRUM.r, stackOff(n - 1, n) + DRUM.r + 8);
        const end = trayPoint(1);
        const e = beats.park;
        drum.set(lastLow.x, lastLow.y, lastLow.z).lerp(tmp.set(end.x, end.y + 2, end.z + 6), e);
        drum.y += Math.sin(e * Math.PI) * 10;
      }

      holdAt(fox, 'L', tmp.copy(REST_L), tmp2.set(0, -1, 0));

      // Right paw: in front of the chest, drawn toward the drum, the pole pointing at it.
      fox.armR.getWorldPosition(shoulder);
      rest.copy(REST_R);
      fox.body.localToWorld(rest);
      const g = gripPoint(shoulder, rest, drum, REACH);
      paw.set(g.x, g.y, g.z);
      if (finale && beats.park >= 1) {
        // Let go: the pole leans on the crate's edge.
        park.set(TRAY.x - 26, -(TRAY.top - 26), TRAY.z + 2);
        roller.place(drum, park, 0.35);
        const now = snapshot(fox);
        cheer(fox, t);
        mixPose(fox, now, snapshot(fox), beats.cheer);
      } else {
        aim.subVectors(drum, paw).normalize();
        tmp.copy(paw);
        fox.body.worldToLocal(tmp);
        holdAt(fox, 'R', tmp, aim);
        pawWorld(fox, 'R', paw);
        roller.place(drum, paw, plan.load);
      }

      // Left paw: the paint can hangs from it and swings when the paw moves.
      if (finale && from && beats.park < 1) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
      }
      fox.root.updateMatrixWorld(true);
      const lp = pawWorld(fox, 'L', tmp2).x;
      const v = dt > 0 ? (lp - lastPaw) / dt : 0;
      const acc = dt > 0 ? (v - pawSpeed) / dt : 0;
      lastPaw = lp;
      pawSpeed = v;
      swingV += (-30 * swing - 3 * swingV - Math.max(-400, Math.min(400, acc)) * 0.004) * dt;
      swing = Math.max(-0.6, Math.min(0.6, swing + swingV * dt));
      can.rotation.z = swing + Math.sin(t * 1.7) * 0.03;

      // Pip watches the roller, and looks at the stand in the finale.
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const lx = finale ? STAND.x : drum.x;
        const ly = finale ? STAND.bottom - 40 : -drum.y;
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.3, -(ly - 100) / 110)),
          Math.max(-0.4, Math.min(0.5, (lx - x) / 140)),
          0,
        );
      }
      const perk = finale ? 0.18 : plan.step === 'dip' ? 0.1 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The tray: a ring spreads where the drum meets the paint, and the surface wobbles.
      const dipping = plan.step === 'dip';
      if (dipping && !wasDip) dipAt = t;
      wasDip = dipping;
      const ringMat = tray.ring.material as MeshBasicMaterial;
      const since = t - dipAt;
      const ringOn = dipping || (since >= 0 && since < 0.6);
      ringMat.opacity = ringOn ? 0.6 * (dipping ? 1 : 1 - since / 0.6) : 0;
      if (ringOn) {
        tray.ring.position.set(drum.x, -TRAY.top + 1.2, drum.z);
        tray.ring.scale.setScalar(1 + ((t * 1.6) % 1) * 2.5);
      }
      tray.surface.rotation.z = dipping ? Math.sin(t * 9) * 0.015 : 0;
      tray.surface.rotation.x = dipping ? Math.cos(t * 7) * 0.02 : 0;

      // The pages: in the stack, flying to the stand, or leaning on it.
      pages.forEach((page, i) => {
        const at = pageAt(i, progress, n, finaleFor);
        const m = page.mesh;
        if (at.where === 'stack') {
          const p = onPage(0, 0, stackOff(i, n) - PAGE_3D.t / 2);
          m.position.set(p.x + (i % 2 ? 0.3 : -0.3), p.y, p.z);
          m.quaternion.copy(easelQ);
        } else if (at.where === 'fly') {
          const p = flightAt(i, n, at.k);
          m.position.set(p.x, p.y, p.z);
          spinQ.setFromAxisAngle(Z, Math.sin(at.k * Math.PI) * 0.5);
          m.quaternion.slerpQuaternions(easelQ, standQ, at.k).multiply(spinQ);
        } else {
          const p = onStand((hash(i + 3) - 0.5) * 3, 0, standOff(i) - PAGE_3D.t / 2);
          m.position.set(p.x, p.y, p.z);
          spinQ.setFromAxisAngle(Z, (hash(i + 3) - 0.5) * 0.08);
          m.quaternion.copy(standQ).multiply(spinQ);
        }
        const share = paintShare(i, progress, n);
        const fresh = i === plan.page && plan.step === 'roll' ? 1 : 0;
        const wet = Math.max(fresh, 1 - (t - (doneAt[i] ?? -10)) / WET_FOR);
        page.paint(share, Math.max(0, Math.min(1, wet)));
      });

      // Drips run down from the wet edge while rolling; the roller paints over them.
      const rolling = plan.step === 'roll';
      const share = rolling ? paintShare(plan.page, progress, n) : 0;
      const off = stackOff(plan.page, n) + 0.4;
      drips.forEach((d, i) => {
        const dp = dripPlan[i];
        if (!dp || !rolling || share < dp.at) {
          d.visible = false;
          return;
        }
        // Born at the edge when the roll passed `at`, sliding down at a steady pace.
        const bornY = PAGE_3D.h / 2 - dp.at * PAGE_3D.h;
        const age = (share - dp.at) * 4;
        const y = bornY - 2 - age * 6;
        const edgeY = plan.wet;
        d.visible = y < edgeY - 1 && y > -PAGE_3D.h / 2 + 1;
        if (d.visible) {
          const p = onPage(dp.x, y, off);
          d.position.set(p.x, p.y, p.z);
          d.quaternion.copy(easelQ);
        }
      });

      // Specks flick off the drum's ends while it rolls.
      const dy = Math.abs(drum.y - lastDrumY);
      lastDrumY = drum.y;
      specks.points.visible = rolling && dy > 0.05;
      if (specks.points.visible) {
        for (let i = 0; i < SPECKS; i++) {
          const life = (t * 1.8 + hash(i)) % 1;
          const side = i % 2 ? 1 : -1;
          specks.set(
            i,
            drum.x + side * (DRUM.w / 2 + 1 + life * (8 + hash(i + 20) * 10)),
            drum.y + life * 6 - life * life * 16,
            drum.z + 2 + life * 6 * hash(i + 40),
          );
        }
        specks.mat.opacity = 0.9;
        specks.done();
      }

      // Dust drifting in the lamp's light.
      for (let i = 0; i < MOTES; i++) {
        const kk = (t * 0.05 + hash(i)) % 1;
        const a = t * 0.4 + i * 1.7;
        motes.set(
          i,
          BULB.x - 34 + hash(i + 7) * 36 + Math.sin(a) * 4,
          -(BULB.y + 58) + kk * 52,
          BULB.z + 8 + Math.cos(a) * 6,
        );
      }
      motes.mat.opacity = 0.5 + Math.sin(t * 1.3) * 0.15;
      motes.done();
      light.intensity = 700 + Math.sin(t * 2.3) * 30;

      // Finale sparkles round the stand.
      sparks.points.visible = finale && finaleFor > ROLL_FINALE_SPARK;
      if (sparks.points.visible) {
        const s = finaleFor - ROLL_FINALE_SPARK;
        const top = onStand(0, PAGE_3D.h / 4, standOff(n - 1) + 4);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 8 + Math.min(1, s * 1.6) * (14 + hash(i + 70) * 16);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 10;
          sparks.set(i, top.x + Math.cos(a) * r, top.y + Math.sin(a) * r * 0.8 + rise, top.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }
    },
  };
}
