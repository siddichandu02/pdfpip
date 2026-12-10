/*
 * Image to text scene in 3D. The user's photo is clipped to a wooden easel
 * with three lines of writing across it; an open spiral notebook lies
 * propped on a crate in front. Pip, in a checked deerstalker, sweeps a big
 * brass magnifying glass along the writing, a torch in its other paw
 * throwing a warm spot of light where the glass is (dust drifts in the beam).
 *
 * Read: in step with the work the glass slides along each line and the line
 * lights up behind it; the letter under the glass shows big in the lens and
 * every letter it passes hops out of the glass in an arc and lands in the
 * notebook, a little crooked (a puff of paper dust where it lands, Pip's ears
 * twitch). Between lines the glass lifts and swings back. Tidy: the glass
 * comes down to the notebook, the torch follows, and each letter straightens
 * up as the glass passes over it; then the glass draws an underline under the
 * last line, right to left. Finale: a tick in the lens, the glass goes up in
 * a cheer with a glint across it, sparkles round the notebook and a hop. The
 * numbers live in lensPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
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
  type Texture,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, dotTexture, hash, photoTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  CRATE,
  GLASS_R,
  GLASS_TIP,
  LENS_FLOOR,
  LENS_SCALE as S,
  LENS_TURN,
  LINE_COUNT,
  LINE_LEN,
  LINE_U,
  LINE_V,
  NOTE_3D,
  NOTE_V,
  PHOTO_3D,
  PIP_Z,
  UNDERLINE,
  WORDS,
  lensFinale,
  lensPlan,
  letterSlot,
  letterStraight,
  letterTilt,
  lineDone,
  onNote,
  onPhoto,
  type Pt3,
} from './lensPlan';

/** Canvas pixels per unit on the photo's writing layer. */
const PX = 5;
const LETTER_SIZE = 5.6;
/** Letters sit this far off the notebook's pages, above the pages' raised outer edges. */
export const LETTER_Z = 1.3;
/** Seconds a letter takes to fly from the glass to the notebook. */
const FLIGHT = 0.5;
const MOTES = 16;
const PUFF = 10;
const SPARKS = 18;
/** How strongly the torch's beam and its spot show (plain blending, so they read on light pages too). */
const BEAM = 0.16;
const SPOT = 0.75;
const INK = '#2a2140';
const PAPER = new Color('#fffdf7');
const BRASS = new Color('#e8a93a');
const WOOD = new Color('#8a6446');
/** Where the left paw holds the torch, by the chest (body space). */
const TORCH_REST = new Vector3(-5, 15, 10);
/** Model units from the paw to the torch's lens. */
const TORCH_LEN = 7;
const UP = new Vector3(0, 1, 0);
/** The glass held up in the cheer, glass on top. */
const AIM_UP = new Vector3(0.2, 1, 0.2).normalize();

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const v3 = (p: Pt3, out = new Vector3()) => out.set(p.x, p.y, p.z);
/** A colour as CSS for the canvases (getHex gives sRGB, as CSS wants). */
const css = (c: Color, a = 1) => {
  const h = c.getHex();
  return `rgba(${(h >> 16) & 255},${(h >> 8) & 255},${h & 255},${a})`;
};

/** A group placed and tipped like a leaning sheet: x across, y up its face, z out of it. */
function sheetFrame(s: { x: number; bottom: number; z: number; lean: number }) {
  const g = new Group();
  g.position.copy(world(s.x, s.bottom, s.z));
  g.rotation.x = -s.lean;
  return g;
}

/** A soft round rug under Pip, so it has somewhere to stand. */
function buildRug(ctx: PilotContext) {
  const rug = new Mesh(
    ctx.track(new CircleGeometry(30, 28)),
    ctx.track(
      new MeshStandardMaterial({
        color: ctx.pip.clone().lerp(new Color('#2a2140'), 0.55),
        roughness: 0.95,
      }),
    ),
  );
  rug.name = 'lens-rug';
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(1.4, 0.8, 1);
  rug.position.copy(world(150, LENS_FLOOR - 0.2, PIP_Z));
  return rug;
}

/**
 * The easel with the user's photo: three wooden legs, a ledge, a white
 * border, the photo and the writing layer on top of it, and two strips of
 * tape at the top corners.
 */
function buildEasel(ctx: PilotContext) {
  const { track } = ctx;
  const { w, h } = PHOTO_3D;
  const frame = sheetFrame(PHOTO_3D);
  frame.name = 'lens-photo';
  const wood = track(new MeshStandardMaterial({ color: WOOD, roughness: 0.8, flatShading: true }));
  const border = new Mesh(
    track(new BoxGeometry(w + 8, h + 8, 1.2)),
    track(new MeshStandardMaterial({ color: PAPER, roughness: 0.85 })),
  );
  border.position.set(0, h / 2, -0.7);
  const photo = new Mesh(
    track(new PlaneGeometry(w, h)),
    track(
      new MeshStandardMaterial({
        map: photoTexture(track, ctx.thumbs[0], ctx.accent, 264, 216),
        roughness: 0.7,
      }),
    ),
  );
  photo.name = 'lens-photo-face';
  photo.position.set(0, h / 2, 0.02);
  frame.add(border, photo);
  const tape = track(
    new MeshStandardMaterial({
      color: '#ffe3a3',
      roughness: 0.7,
      transparent: true,
      opacity: 0.85,
    }),
  );
  [-1, 1].forEach((side) => {
    const strip = new Mesh(track(new BoxGeometry(14, 4.4, 0.3)), tape);
    strip.position.set(side * (w / 2 + 1), h + 1, 0.4);
    strip.rotation.z = side * -0.66;
    frame.add(strip);
  });
  const ledge = new Mesh(track(new BoxGeometry(w + 14, 3, 6)), wood);
  ledge.position.set(0, -5.5, 1.5);
  frame.add(ledge);

  // Legs: two splayed at the front from the floor up to the top, one behind.
  const legs = new Group();
  legs.name = 'easel-legs';
  // All behind the photo, so only their ends show above it and below the ledge.
  const top = world(PHOTO_3D.x, PHOTO_3D.bottom - h - 10, PHOTO_3D.z - 8);
  const feet = [
    world(PHOTO_3D.x - w / 2 + 2, LENS_FLOOR, PHOTO_3D.z - 3),
    world(PHOTO_3D.x + w / 2 - 2, LENS_FLOOR, PHOTO_3D.z - 3),
    world(PHOTO_3D.x, LENS_FLOOR, PHOTO_3D.z - 36),
  ];
  feet.forEach((foot) => {
    const len = foot.distanceTo(top);
    const leg = new Mesh(track(new BoxGeometry(3, len, 2.4)), wood);
    leg.position.copy(foot).add(top).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(UP, top.clone().sub(foot).normalize());
    legs.add(leg);
  });
  return { frame, legs };
}

/**
 * The writing on the photo: a pale band, a grey bar for each line and the
 * accent fill that follows the glass, redrawn when the reading moves on.
 */
function writingLayer(track: Track, accent: Color) {
  const { w, h } = PHOTO_3D;
  const cw = Math.round(w * PX);
  const ch = Math.round(h * PX);
  const face = canvasTexture(track, cw, ch, () => {});
  let drawn = '';
  const draw = (done: readonly number[]) => {
    const g = face.g;
    const key = done.map((d) => Math.round(d * 100)).join();
    if (!g || key === drawn) return;
    drawn = key;
    g.clearRect(0, 0, cw, ch);
    for (let i = 0; i < LINE_COUNT; i++) {
      const x = (LINE_U + w / 2) * PX;
      const y = (h - (LINE_V[i] ?? 0) - 3) * PX;
      const len = (LINE_LEN[i] ?? 40) * PX;
      g.fillStyle = 'rgba(255,253,247,0.78)';
      g.beginPath();
      g.roundRect?.(x - 8, y - 6, len + 16, 6 * PX + 12, 14);
      g.fill();
      // The words as short grey dashes, so the line reads as writing.
      g.fillStyle = 'rgba(110,100,140,0.75)';
      const word = WORDS[i] ?? '';
      const step = len / word.length;
      [...word].forEach((c, k) => {
        if (c === ' ') return;
        g.fillRect(x + k * step + 2, y + 6, step - 4, 6 * PX - 12);
      });
      const d = done[i] ?? 0;
      if (d > 0) {
        g.fillStyle = css(accent, 0.9);
        g.fillRect(x, y + 6, len * d, 6 * PX - 12);
      }
    }
    face.tex.needsUpdate = true;
  };
  const mesh = new Mesh(
    track(new PlaneGeometry(w, h)),
    track(new MeshBasicMaterial({ map: face.tex, transparent: true, depthWrite: false })),
  );
  mesh.name = 'lens-writing';
  mesh.position.set(0, h / 2, 0.1);
  return { mesh, draw };
}

/** The crate the notebook rests on, slatted, with a little stencilled mark in the accent. */
function buildCrate(ctx: PilotContext) {
  const { track } = ctx;
  const crate = new Group();
  crate.name = 'lens-crate';
  const wood = track(
    new MeshStandardMaterial({ color: '#a0785a', roughness: 0.85, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#6e4f3a', roughness: 0.9, flatShading: true }),
  );
  const w = CRATE.x1 - CRATE.x0;
  const d = CRATE.front - CRATE.back;
  const hgt = LENS_FLOOR - CRATE.top;
  const mid = (CRATE.x0 + CRATE.x1) / 2;
  const zMid = (CRATE.front + CRATE.back) / 2;
  const body = new Mesh(track(new BoxGeometry(w, hgt, d)), dark);
  body.position.copy(world(mid, CRATE.top + hgt / 2, zMid));
  crate.add(body);
  for (let i = 0; i < 3; i++) {
    const slat = new Mesh(track(new BoxGeometry(w + 0.6, hgt / 3 - 1.4, 1)), wood);
    slat.position.copy(world(mid, CRATE.top + (i + 0.5) * (hgt / 3), CRATE.front + 0.3));
    crate.add(slat);
  }
  const mark = new Mesh(
    track(new CircleGeometry(3, 16)),
    track(new MeshBasicMaterial({ color: ctx.accent, transparent: true, opacity: 0.75 })),
  );
  mark.position.copy(world(CRATE.x1 - 12, CRATE.top + hgt / 2, CRATE.front + 0.9));
  crate.add(mark);
  return crate;
}

/** A canvas texture for one letter, cached by character and colour. */
function letterTextures(track: Track) {
  const cache = new Map<string, Texture>();
  return (ch: string, color: string) => {
    const key = `${ch}|${color}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const { tex } = canvasTexture(track, 128, 128, (g) => {
      g.fillStyle = color;
      g.font = '800 104px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(ch, 64, 102);
    });
    cache.set(key, tex);
    return tex;
  };
}

/**
 * The open spiral notebook: a cover in Pip's colour, two ruled pages in a
 * shallow V, wire rings along the top and the underline (scaled as it is
 * drawn). Letters are added to `frame` by the pilot.
 */
function buildNotebook(ctx: PilotContext) {
  const { track } = ctx;
  const { w, h } = NOTE_3D;
  const frame = sheetFrame(NOTE_3D);
  frame.name = 'notebook';
  const cover = new Mesh(
    track(new BoxGeometry(w + 4, h + 3, 1)),
    track(
      new MeshStandardMaterial({
        color: ctx.pip.clone().lerp(new Color('#1b1033'), 0.35),
        roughness: 0.7,
        flatShading: true,
      }),
    ),
  );
  cover.position.set(0, h / 2, -0.9);
  frame.add(cover);
  const { tex } = canvasTexture(track, 128, 72, (g) => {
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, 128, 72);
    g.strokeStyle = '#cfe3f5';
    g.lineWidth = 1.2;
    NOTE_V.forEach((v) => {
      const y = 72 - ((v - 0.6) / h) * 72;
      g.beginPath();
      g.moveTo(4, y);
      g.lineTo(124, y);
      g.stroke();
    });
    g.strokeStyle = 'rgba(255,107,139,0.5)';
    g.beginPath();
    g.moveTo(10, 0);
    g.lineTo(10, 72);
    g.stroke();
  });
  const paper = track(new MeshStandardMaterial({ map: tex, roughness: 0.85, side: DoubleSide }));
  // Two pages meeting in a shallow V at the gutter.
  [-1, 1].forEach((side) => {
    const page = new Mesh(track(new PlaneGeometry(w / 2, h)), paper);
    const uv = page.geometry.attributes.uv;
    if (uv) {
      for (let i = 0; i < uv.count; i++)
        uv.setX(i, side < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    }
    page.position.set((side * w) / 4, h / 2, 0.35);
    page.rotation.y = side * -0.035;
    frame.add(page);
  });
  const wire = track(
    new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.25, metalness: 0.7 }),
  );
  for (let i = 0; i < 8; i++) {
    const ring = new Mesh(track(new TorusGeometry(1.4, 0.3, 5, 10)), wire);
    ring.position.set(-w / 2 + 5 + i * ((w - 10) / 7), h + 0.6, 0);
    ring.rotation.y = Math.PI / 2;
    frame.add(ring);
  }
  const underline = new Mesh(
    track(new BoxGeometry(1, 0.9, 0.3)),
    track(new MeshBasicMaterial({ color: ctx.accent })),
  );
  underline.name = 'note-underline';
  underline.visible = false;
  frame.add(underline);
  return { frame, underline };
}

/**
 * The magnifying glass: a long wooden handle out of the fist, a brass collar
 * and ring, the glass, the view inside it (the letter under the glass, big)
 * and a glint. Points along -y out of the paw like the other props; `tip` is
 * the middle of the glass.
 */
function buildGlass(accent: Color, track: Track): Tool & { view: Mesh; glint: Mesh } {
  const group = new Group();
  group.name = 'magnifier';
  const mat = (color: Color | string, rough = 0.5, metal = 0) =>
    track(
      new MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true }),
    );
  const handleLen = GLASS_TIP - GLASS_R + 5;
  const handle = new Mesh(track(new CylinderGeometry(1.3, 1.6, handleLen, 8)), mat(WOOD, 0.6));
  handle.position.y = 5 - handleLen / 2;
  const knob = new Mesh(track(new SphereGeometry(1.8, 10, 8)), mat(WOOD, 0.6));
  knob.position.y = 5;
  const band = new Mesh(track(new CylinderGeometry(1.7, 1.7, 1.4, 10)), mat(accent, 0.5));
  band.position.y = 1;
  const collar = new Mesh(track(new CylinderGeometry(1.5, 1.2, 2.6, 10)), mat(BRASS, 0.3, 0.6));
  collar.position.y = -(GLASS_TIP - GLASS_R) - 0.6;
  const ring = new Mesh(track(new TorusGeometry(GLASS_R, 1.25, 8, 32)), mat(BRASS, 0.3, 0.5));
  ring.position.y = -GLASS_TIP;
  const glass = new Mesh(
    track(new CircleGeometry(GLASS_R - 0.4, 32)),
    track(
      new MeshStandardMaterial({
        color: '#eaf8ff',
        roughness: 0.05,
        metalness: 0.1,
        transparent: true,
        opacity: 0.35,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  glass.position.y = -GLASS_TIP;
  const view = new Mesh(
    track(new CircleGeometry(GLASS_R - 0.6, 32)),
    track(new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide })),
  );
  view.name = 'glass-view';
  view.position.set(0, -GLASS_TIP, 0.15);
  const glint = new Mesh(
    track(new PlaneGeometry(1.6, GLASS_R * 2.2)),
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
  glint.position.set(0, -GLASS_TIP, 0.4);
  glint.rotation.z = 0.6;
  group.add(handle, knob, band, collar, ring, glass, view, glint);
  const tip = new Object3D();
  tip.name = 'glass-tip';
  tip.position.y = -GLASS_TIP;
  group.add(tip);
  return { group, tip, view, glint };
}

/**
 * What the glass shows: the letter under it, big, on the photo's paper
 * colour with a highlight; a tick once the reading is done.
 */
function glassView(track: Track, accent: Color) {
  const face = canvasTexture(track, 128, 128, () => {});
  let drawn = '';
  const draw = (letter: string | null) => {
    const g = face.g;
    const key = letter ?? '✓';
    if (!g || key === drawn) return;
    drawn = key;
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(244,251,255,0.9)';
    g.beginPath();
    g.arc(64, 64, 64, 0, Math.PI * 2);
    g.fill();
    if (letter === null) {
      g.strokeStyle = css(accent);
      g.lineWidth = 14;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(34, 66);
      g.lineTo(56, 88);
      g.lineTo(96, 42);
      g.stroke();
    } else if (letter.trim()) {
      g.fillStyle = INK;
      g.font = '800 92px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(letter, 64, 70);
    }
    // The highlight arc in the top left of the glass.
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(64, 64, 46, Math.PI * 1.05, Math.PI * 1.45);
    g.stroke();
    face.tex.needsUpdate = true;
  };
  return { tex: face.tex, draw };
}

/** A small torch: a body in the accent, a wider head and a glowing lens at the front (-y). */
function buildTorch(accent: Color, track: Track): Tool {
  const group = new Group();
  group.name = 'torch';
  const body = new Mesh(
    track(new CylinderGeometry(1.4, 1.4, 6, 10)),
    track(new MeshStandardMaterial({ color: accent, roughness: 0.45, flatShading: true })),
  );
  body.position.y = -1.5;
  const head = new Mesh(
    track(new CylinderGeometry(2.3, 1.5, 2.6, 12)),
    track(new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.3, metalness: 0.6 })),
  );
  head.position.y = -TORCH_LEN + 2.2;
  const lens = new Mesh(
    track(new CircleGeometry(2, 14)),
    track(new MeshBasicMaterial({ color: '#fff4c9' })),
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -TORCH_LEN + 0.85;
  group.add(body, head, lens);
  const tip = new Object3D();
  tip.name = 'torch-tip';
  tip.position.y = -TORCH_LEN;
  group.add(tip);
  return { group, tip };
}

/**
 * A checked deerstalker: a round crown, peaks front and back, and ear flaps
 * tied up on top with a little bow in the accent.
 */
function buildDeerstalker(fox: Fox, accent: Color, track: Track) {
  const hat = new Group();
  hat.name = 'deerstalker';
  const { tex } = canvasTexture(track, 64, 64, (g) => {
    g.fillStyle = '#b48a5e';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(90,60,40,0.45)';
    for (let i = 0; i < 64; i += 16) {
      g.fillRect(i, 0, 6, 64);
      g.fillRect(0, i, 64, 6);
    }
    g.fillStyle = css(accent, 0.55);
    for (let i = 8; i < 64; i += 16) {
      g.fillRect(i, 0, 1.5, 64);
      g.fillRect(0, i, 64, 1.5);
    }
  });
  const cloth = track(new MeshStandardMaterial({ map: tex, roughness: 0.9, side: DoubleSide }));
  const crown = new Mesh(
    track(new SphereGeometry(10.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    cloth,
  );
  crown.scale.set(1.05, 0.78, 1.05);
  hat.add(crown);
  [1, -1].forEach((side) => {
    const peak = new Mesh(
      track(new CylinderGeometry(7.5, 7.5, 0.7, 16, 1, false, -Math.PI / 2, Math.PI)),
      cloth,
    );
    peak.scale.set(1, 1, 0.75);
    peak.position.set(0, 0.2, side * 8.6);
    peak.rotation.set(side * 0.22, side < 0 ? Math.PI : 0, 0);
    hat.add(peak);
  });
  [-1, 1].forEach((side) => {
    const flap = new Mesh(track(new BoxGeometry(5, 1, 7)), cloth);
    flap.position.set(side * 6.4, 7.2, 0);
    flap.rotation.z = side * -0.5;
    hat.add(flap);
  });
  const bow = new Mesh(
    track(new TorusGeometry(1.4, 0.5, 5, 10)),
    track(new MeshStandardMaterial({ color: accent, roughness: 0.6 })),
  );
  bow.position.set(0, 8.6, 0);
  bow.rotation.x = Math.PI / 2;
  const knot = new Mesh(
    track(new SphereGeometry(0.9, 8, 6)),
    track(new MeshStandardMaterial({ color: accent, roughness: 0.6 })),
  );
  knot.position.set(0, 8.4, 0);
  hat.add(bow, knot);
  hat.position.set(0, 24.5, 0);
  hat.rotation.x = -0.08;
  fox.head.add(hat);
  return hat;
}

/** One letter on its way to the notebook, or sitting in it. */
interface Letter {
  line: number;
  index: number;
  mesh: Mesh;
  /** When it left the glass (seconds), or -1 while it is still on the photo. */
  born: number;
  from: Vector3;
}

/** Builds the Image to text scene's 3D cast and returns its per-frame update. */
export function lensPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;

  ctx.scene.add(buildRug(ctx));
  const easel = buildEasel(ctx);
  ctx.scene.add(easel.frame, easel.legs);
  const writing = writingLayer(track, ctx.accent);
  easel.frame.add(writing.mesh);
  ctx.scene.add(buildCrate(ctx));
  const note = buildNotebook(ctx);
  ctx.scene.add(note.frame);

  // Letters: one plane per character that is not a space, all parked until lifted.
  const texFor = letterTextures(track);
  const accentCss = css(ctx.accent);
  const letterGeo = track(new PlaneGeometry(LETTER_SIZE, LETTER_SIZE));
  const letters: Letter[] = [];
  WORDS.forEach((text, line) => {
    [...text].forEach((ch, index) => {
      if (ch === ' ') return;
      const mesh = new Mesh(
        letterGeo,
        track(
          new MeshBasicMaterial({
            map: texFor(ch, index === 0 ? accentCss : INK),
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
          }),
        ),
      );
      mesh.name = `letter-${line}-${index}`;
      mesh.visible = false;
      mesh.renderOrder = 3;
      note.frame.add(mesh);
      letters.push({ line, index, mesh, born: -1, from: new Vector3() });
    });
  });

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.04, LENS_TURN, 0);
  ctx.scene.add(fox.root);
  buildDeerstalker(fox, ctx.accent, track);
  const glass = buildGlass(ctx.accent, track);
  fox.gripR.add(glass.group);
  const view = glassView(track, ctx.accent);
  (glass.view.material as MeshBasicMaterial).map = view.tex;
  const torch = buildTorch(ctx.accent, track);
  fox.gripL.add(torch.group);

  // The torch's beam: an open cone from the torch to the spot, a soft spot of light and a warm light.
  const warm = new Color('#ffd98a');
  const beam = new Mesh(
    track(new ConeGeometry(1, 1, 20, 1, true)),
    track(
      new MeshBasicMaterial({
        color: warm,
        transparent: true,
        opacity: BEAM,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  beam.name = 'torch-beam';
  ctx.scene.add(beam);
  const spot = new Mesh(
    track(new PlaneGeometry(22, 22)),
    track(
      new MeshBasicMaterial({
        map: dotTexture(track),
        color: warm,
        transparent: true,
        opacity: SPOT,
        depthWrite: false,
      }),
    ),
  );
  spot.name = 'torch-spot';
  ctx.scene.add(spot);
  const light = new PointLight(warm, 700, 90, 1.6);
  ctx.scene.add(light);

  const motes = buildPoints(MOTES, 2, warm.clone().lerp(PAPER, 0.4), track, true);
  motes.mat.blending = NormalBlending;
  ctx.scene.add(motes.points);
  const puff = buildPoints(PUFF, 2.2, new Color('#e9e4f5'), track, false);
  puff.points.visible = false;
  ctx.scene.add(puff.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const parentQ = new Quaternion();
  const upQ = new Quaternion();
  const basis = new Matrix4();
  const axisX = new Vector3();
  const axisY = new Vector3();
  const axisZ = new Vector3();
  const target = new Vector3();
  const aim = new Vector3();
  const shoulder = new Vector3();
  const tipWorld = new Vector3();
  const torchPaw = new Vector3();
  const torchTip = new Vector3();
  const spotAt = new Vector3();
  const local = new Vector3();
  const to = new Vector3();
  const puffAt = new Vector3();
  let x = lensPlan(0).standX;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let landedAt = -10;
  let twitch = 0;
  const spotFollow = v3(onPhoto(LINE_U, LINE_V[0] ?? 0));

  return {
    update(progress, t, dt) {
      const p = Number.isFinite(progress) ? clamp01(progress) : 0;
      const plan = lensPlan(p);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = lensFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // Feet: Pip shuffles along with the glass (no lag, so the glass stays on its line).
      const before = x;
      x = finale ? follow(x, plan.standX, 4, dt) : plan.standX;
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.min(40, Math.abs(x - before) / dt) : 0;
      fox.root.position.copy(world(x, LENS_FLOOR - beats.hop * 7 * beats.cheer, PIP_Z));
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: the middle of the glass on its mark, the handle along the reach.
      fox.armR.getWorldPosition(shoulder);
      v3(plan.lens, target);
      aim.subVectors(target, shoulder).normalize();
      reachWithTip(fox, 'R', glass, target, aim);

      // Left paw: the torch by the chest, pointed at the spot under the glass.
      const onPaper = plan.step === 'read' || plan.step === 'move' ? 'photo' : 'note';
      if (onPaper === 'photo') {
        const share = plan.step === 'read' ? lineDone(p, plan.line) : 1;
        v3(
          onPhoto(LINE_U + share * (LINE_LEN[plan.line] ?? 40), LINE_V[plan.line] ?? 0, 0.3),
          spotAt,
        );
      } else {
        v3(onNote(plan.lens.x - NOTE_3D.x, NOTE_V[plan.line] ?? 0, 0.6), spotAt);
      }
      spotFollow.set(
        follow(spotFollow.x, spotAt.x, 9, dt),
        follow(spotFollow.y, spotAt.y, 9, dt),
        follow(spotFollow.z, spotAt.z, 9, dt),
      );
      pawWorld(fox, 'L', torchPaw);
      holdAt(
        fox,
        'L',
        local.set(TORCH_REST.x, TORCH_REST.y + Math.sin(t * 1.7) * 0.3, TORCH_REST.z),
        to.subVectors(spotFollow, torchPaw).normalize(),
      );

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
          // The glass goes up handle down, held high.
          fox.root.updateMatrixWorld(true);
          const parent = fox.gripR.parent ?? fox.gripR;
          parent.getWorldQuaternion(parentQ).invert();
          // Glass on top (the tool's -y along AIM_UP), its face toward the viewer.
          axisY.copy(AIM_UP).negate();
          axisZ.set(0, 0, 1).addScaledVector(axisY, -axisY.z).normalize();
          axisX.crossVectors(axisY, axisZ);
          upQ.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
          fox.gripR.quaternion.copy(parentQ.multiply(upQ));
        }
      }

      // Pip watches the glass, leaning in a little while it reads.
      fox.root.updateMatrixWorld(true);
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.15, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const lx = plan.look.x - x;
        const ly = plan.look.y + (LENS_FLOOR - 74);
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.35, -ly / 60)),
          Math.max(-0.4, Math.min(0.55, lx / 110)),
          plan.reading ? Math.sin(t * 5) * 0.05 : 0,
        );
      }
      twitch = Math.max(0, twitch - dt * 5);
      const perk = finale ? 0.18 : twitch * 0.2;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk * 0.4;

      // The writing lights up behind the glass.
      writing.draw(Array.from({ length: LINE_COUNT }, (_, i) => lineDone(p, i)));

      // The glass shows the letter under it, or a tick once the reading is done.
      const word = WORDS[plan.line] ?? '';
      const n = plan.letters[plan.line] ?? 0;
      const reading = plan.step === 'read' || plan.step === 'move';
      view.draw(reading ? (word[Math.min(n, word.length - 1)] ?? '') : null);
      // Keep the view upright on screen whichever way the handle points.
      fox.root.updateMatrixWorld(true);
      (glass.view.parent ?? glass.view).getWorldQuaternion(parentQ).invert();
      glass.view.quaternion.copy(parentQ);

      // Letters: each one hops out of the glass when it is read and lands in the notebook.
      glass.tip.getWorldPosition(tipWorld);
      note.frame.updateMatrixWorld(true);
      for (const l of letters) {
        const lifted = l.index < (plan.letters[l.line] ?? 0);
        if (!lifted) {
          l.born = -1;
          l.mesh.visible = false;
          continue;
        }
        if (l.born < 0) {
          // Lifted this frame while the glass was over it, or already lifted when the scene opened.
          const live = reading && l.line === plan.line;
          l.born = live ? t : t - FLIGHT;
          l.from.copy(tipWorld);
          note.frame.worldToLocal(l.from);
        }
        l.mesh.visible = true;
        const slot = letterSlot(l.line, l.index);
        const age = clamp01((t - l.born) / FLIGHT);
        const straight = letterStraight(plan.tidied, l.line, l.index);
        const tilt = letterTilt(l.line, l.index) * (1 - straight);
        if (age < 1) {
          const e = age * age * (3 - 2 * age);
          l.mesh.position.set(
            l.from.x + (slot.u - l.from.x) * e,
            l.from.y + (slot.v + LETTER_SIZE / 2 - l.from.y) * e + Math.sin(age * Math.PI) * 10,
            l.from.z + (LETTER_Z - l.from.z) * e + Math.sin(age * Math.PI) * 6,
          );
          l.mesh.rotation.set(0, 0, tilt + (1 - e) * -tilt * 5);
          l.mesh.scale.setScalar(2 - e);
          if (t - l.born + dt >= FLIGHT && t - l.born < FLIGHT + dt * 1.5) {
            landedAt = t;
            twitch = 1;
            puffAt.set(slot.u, slot.v, 0.6);
            note.frame.localToWorld(puffAt);
          }
        } else {
          // Settled: a crooked letter that straightens, with a small bob as it does.
          const bob = straight > 0 && straight < 1 ? Math.sin(straight * Math.PI) * 1.2 : 0;
          l.mesh.position.set(slot.u, slot.v + LETTER_SIZE / 2 + bob, LETTER_Z);
          l.mesh.rotation.set(0, 0, tilt);
          l.mesh.scale.setScalar(1 + bob * 0.08);
        }
      }

      // A puff of paper dust where the last letter landed.
      const ps = t - landedAt;
      puff.points.visible = ps >= 0 && ps < 0.4;
      if (puff.points.visible) {
        for (let i = 0; i < PUFF; i++) {
          const a = (i / PUFF) * Math.PI * 2;
          const r = 1 + ps * 14;
          puff.set(
            i,
            puffAt.x + Math.cos(a) * r,
            puffAt.y + Math.abs(Math.sin(a)) * r * 0.6,
            puffAt.z + 1,
          );
        }
        puff.mat.opacity = 0.8 * (1 - ps / 0.4);
        puff.done();
      }

      // The underline, drawn right to left as the glass passes.
      const len = UNDERLINE.from.u - UNDERLINE.to.u;
      note.underline.visible = plan.underline > 0.01;
      note.underline.scale.x = Math.max(0.01, plan.underline * len);
      note.underline.position.set(
        UNDERLINE.from.u - (plan.underline * len) / 2,
        UNDERLINE.from.v,
        LETTER_Z,
      );

      // The torch's beam and its spot.
      torch.tip.getWorldPosition(torchTip);
      to.subVectors(torchTip, spotFollow);
      const beamLen = to.length();
      beam.position.copy(spotFollow).addScaledVector(to, 0.5);
      beam.quaternion.setFromUnitVectors(UP, to.normalize());
      beam.scale.set(8, beamLen, 8);
      const flicker = 0.9 + Math.sin(t * 23) * 0.04 + Math.sin(t * 7.3) * 0.04;
      (beam.material as MeshBasicMaterial).opacity = BEAM * flicker;
      spot.position.copy(spotFollow);
      spot.rotation.set(onPaper === 'photo' ? -PHOTO_3D.lean : -NOTE_3D.lean, 0, 0);
      spot.scale.setScalar(onPaper === 'photo' ? 1 : 0.85);
      (spot.material as MeshBasicMaterial).opacity = SPOT * flicker;
      light.position.copy(spotFollow).add(local.set(0, 4, 14));
      light.intensity = 700 * flicker;

      // Dust drifting in the beam.
      for (let i = 0; i < MOTES; i++) {
        const k = (t * 0.12 + hash(i)) % 1;
        const a = t * 0.7 + i * 2.3;
        const r = k * 6;
        motes.set(
          i,
          torchTip.x + (spotFollow.x - torchTip.x) * k + Math.cos(a) * r,
          torchTip.y + (spotFollow.y - torchTip.y) * k + Math.sin(a) * r,
          torchTip.z + (spotFollow.z - torchTip.z) * k + 2,
        );
      }
      motes.mat.opacity = 0.55 + Math.sin(t * 1.3) * 0.15;
      motes.done();

      // Finale: a glint across the glass, sparkles round the notebook.
      const glintMat = glass.glint.material as MeshBasicMaterial;
      const g = finale ? span(finaleFor, 0.45, 1.05) : 0;
      glintMat.opacity = g > 0 && g < 1 ? Math.sin(g * Math.PI) * 0.9 : 0;
      glass.glint.position.x = (g * 2 - 1) * GLASS_R;

      sparks.points.visible = finale && finaleFor > 0.2;
      if (sparks.points.visible) {
        const s = finaleFor - 0.2;
        const c = onNote(0, NOTE_3D.h / 2, 4);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 18 + Math.min(1, s * 1.6) * (14 + hash(i + 70) * 16);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 12;
          sparks.set(i, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.6 + rise, c.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }
    },
  };
}
