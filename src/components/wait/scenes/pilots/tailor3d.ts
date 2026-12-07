/*
 * Resize scene in 3D. A cutting board with a green cutting mat leans on a
 * tailor's table; the user's photo is pinned to it with the new size chalked
 * on as a dashed pattern. Pip, in round spectacles with a tape measure round
 * its neck, stands side-on on a low step and guides a pair of giant shears
 * round the pattern: the blades snip open and shut, the tips follow the cut
 * exactly as far as the real progress has got, the cut line grows behind
 * them, paper snippets flutter down, and each finished side's offcut curls
 * up off the mat. Pip shuffles along the step to keep the cut in reach and
 * holds a piece of tailor's chalk in its other paw. A wooden spool of thread
 * sits on the table and a tape measure hangs over its front edge (the flat
 * helper keeps it taut). Finale: the shears snap shut and come away, the
 * offcuts and their pins drop off the board, the cut piece floats off the
 * mat, turns to the viewer and gets an accent frame, a size tag swings in on
 * its string, Pip snips the air twice and cheers among sparkles. The numbers
 * live in tailorPlan.ts.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import type { Box } from '../tailorPath';
import { buildPoints, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BOARD_3D,
  FLOOR_Y,
  PHOTO_3D,
  SHEARS_LONG,
  STEP_3D,
  TABLE_3D,
  TAILOR_HOME,
  TAILOR_SCALE as S,
  TAILOR_TURN,
  TAILOR_Z,
  cutAt,
  onBoard,
  pattern3D,
  safe,
  shearsGrip,
  sidesCut,
  snipAt,
  standFor,
  tailorFinale,
} from './tailorPlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const SNIPPETS = 18;
const SPARKS = 16;
/** Canvas pixels per scene unit for the photo and its chalk overlay. */
const PX = 3;
/** Model units from the finger rings to the blade tips (the paw draws them S times bigger). */
const SHEARS = SHEARS_LONG / S;
/** Where the blades cross, model units below the rings. */
const PIVOT = 6;
/** The chalk held by the chest while cutting, in Pip's body space. */
const CHALK_HOME = new Vector3(-7, 17, 9);
/** Where the shears come away to once the cut closes, relative to its end (scene units). */
const AWAY = { dx: -6, dy: -16, off: 20 };

/** A canvas texture of the given size, drawn by `draw`. */
function canvasTexture(
  track: Track,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g);
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  return { tex, canvas: c, g };
}

/** The green cutting mat: a fine grid, a brighter one every five squares, ruler ticks and an angle line. */
function matTexture(track: Track) {
  const w = BOARD_3D.w * 2;
  const h = BOARD_3D.h * 2;
  return canvasTexture(track, w, h, (g) => {
    g.fillStyle = '#2f6b5e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i * 10 <= Math.max(w, h); i++) {
      g.fillStyle = i % 5 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
      const thick = i % 5 === 0 ? 1.4 : 0.8;
      g.fillRect(i * 10, 0, thick, h);
      g.fillRect(0, i * 10, w, thick);
    }
    g.fillStyle = '#ffd98a';
    for (let x = 6; x < w; x += 5) g.fillRect(x, h - (x % 25 === 6 ? 9 : 5), 1, 9);
    for (let y = 6; y < h; y += 5) g.fillRect(0, y, y % 25 === 6 ? 9 : 5, 1);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(w - 70, h);
    g.lineTo(w, h - 70);
    g.stroke();
  }).tex;
}

/** The user's photo, or a drawn landscape like the flat scene's when there is none. */
function photoTexture(track: Track, url: string | undefined, accent: Color) {
  const w = PHOTO_3D.w * PX;
  const h = PHOTO_3D.h * PX;
  const { tex, g } = canvasTexture(track, w, h, (ctx) => {
    ctx.fillStyle = `#${new Color('#4cc9f0').lerp(new Color('#f4f1ff'), 0.55).getHexString()}`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `#${accent.clone().lerp(PAPER, 0.15).getHexString()}`;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.3, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f8f6a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.quadraticCurveTo(w * 0.28, h * 0.42, w * 0.55, h * 0.72);
    ctx.quadraticCurveTo(w * 0.8, h * 0.95, w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#3ddc97';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.9);
    ctx.quadraticCurveTo(w * 0.4, h * 0.66, w, h * 0.86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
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

/** The tape measure's yellow band with black ticks, repeating along its length. */
function tapeTexture(track: Track) {
  const tex = canvasTexture(track, 64, 16, (g) => {
    g.fillStyle = '#ffc857';
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#1b1633';
    for (let x = 0; x < 64; x += 4) g.fillRect(x, 0, 1, x % 16 === 0 ? 9 : 5);
    g.fillRect(0, 15, 64, 1);
  }).tex;
  tex.wrapS = RepeatWrapping;
  return tex;
}

/** A plane showing the part of the photo inside `r` (scene units, as drawn flat). */
function photoPart(track: Track, r: Box, mat: Material) {
  const geo = track(new PlaneGeometry(r.w, r.h));
  const uv = geo.attributes.uv as BufferAttribute;
  const u0 = (r.x - PHOTO_3D.x) / PHOTO_3D.w;
  const u1 = (r.x + r.w - PHOTO_3D.x) / PHOTO_3D.w;
  const v1 = 1 - (r.y - PHOTO_3D.y) / PHOTO_3D.h;
  const v0 = 1 - (r.y + r.h - PHOTO_3D.y) / PHOTO_3D.h;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  return new Mesh(geo, mat);
}

/**
 * Giant tailor's shears, held by the finger rings and pointing down out of
 * the paw like every prop (see pip3d/tools). The two halves turn about the
 * pivot screw, so `open` (0 shut to 1 wide) snips the blades.
 */
function buildShears(accent: Color, track: Track) {
  const steel = track(
    new MeshStandardMaterial({
      color: '#dcd8ea',
      roughness: 0.25,
      metalness: 0.25,
      flatShading: true,
    }),
  );
  const edge = track(
    new MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0.1 }),
  );
  const handle = track(
    new MeshStandardMaterial({
      color: accent.clone().lerp(INK, 0.15),
      roughness: 0.5,
      flatShading: true,
    }),
  );
  const group = new Group();
  group.name = 'shears';
  const halves = [-1, 1].map((side) => {
    const half = new Group();
    half.position.set(0, -PIVOT, 0);
    group.add(half);
    // The blade, tapering to its tip, with a bright bevel along the cutting edge.
    const bladeGeo = track(new CylinderGeometry(0.3, 1.7, SHEARS - PIVOT, 4, 1));
    bladeGeo.translate(0, -(SHEARS - PIVOT) / 2, 0);
    bladeGeo.scale(1, 1, 0.45);
    const blade = new Mesh(bladeGeo, steel);
    blade.position.x = side * 0.45;
    half.add(blade);
    const bevel = new Mesh(track(new BoxGeometry(0.2, SHEARS - PIVOT - 2, 0.3)), edge);
    bevel.position.set(-side * 0.35, -(SHEARS - PIVOT) / 2, 0.3);
    half.add(bevel);
    // The shank up to the finger ring, splayed out to the side.
    const shank = new Mesh(track(new BoxGeometry(1.1, PIVOT, 0.6)), steel);
    shank.position.set(side * 1.3, PIVOT / 2, 0);
    shank.rotation.z = -side * 0.35;
    half.add(shank);
    const ring = new Mesh(track(new TorusGeometry(2, 0.65, 5, 10)), handle);
    ring.position.set(side * 2.6, PIVOT + 0.8, 0);
    ring.scale.set(1, 0.8, 1);
    half.add(ring);
    return { half, side };
  });
  const screw = new Mesh(track(new OctahedronGeometry(0.9, 0)), handle);
  screw.position.set(0, -PIVOT, 0.5);
  group.add(screw);
  const tip = new Object3D();
  tip.name = 'shear-tips';
  tip.position.y = -SHEARS;
  group.add(tip);
  const tool: Tool = { group, tip };
  return {
    tool,
    open(k: number) {
      const a = 0.04 + 0.26 * Math.min(1, Math.max(0, k));
      for (const { half, side } of halves) half.rotation.z = side * a;
    },
  };
}

/** Round wire spectacles on Pip's nose, and the tape measure draped round its neck. */
function dressTailor(fox: Fox, track: Track) {
  const wire = track(
    new MeshStandardMaterial({ color: '#3b3358', roughness: 0.35, metalness: 0.6 }),
  );
  const glass = track(
    new MeshStandardMaterial({
      color: '#dff3ff',
      transparent: true,
      opacity: 0.22,
      roughness: 0.05,
      depthWrite: false,
    }),
  );
  const specs = new Group();
  specs.name = 'spectacles';
  for (const side of [-1, 1]) {
    const rim = new Mesh(track(new TorusGeometry(2.9, 0.38, 5, 14)), wire);
    rim.position.set(side * 6.4, 0, 0);
    rim.rotation.y = -side * 0.33;
    const lens = new Mesh(track(new SphereGeometry(2.8, 12, 6)), glass);
    lens.scale.set(1, 1, 0.18);
    lens.position.copy(rim.position);
    lens.rotation.copy(rim.rotation);
    const arm = new Mesh(track(new BoxGeometry(0.4, 0.4, 8)), wire);
    arm.position.set(side * 9.2, 0.6, -4);
    specs.add(rim, lens, arm);
  }
  const bridge = new Mesh(track(new TorusGeometry(1.4, 0.32, 4, 8, Math.PI)), wire);
  bridge.position.set(0, 0.4, 1.4);
  specs.add(bridge);
  specs.position.set(0, 18.3, 9.2);
  fox.head.add(specs);

  const tape = tapeTexture(track);
  tape.repeat.set(10, 1);
  const curve = new CatmullRomCurve3(
    [
      [-4.6, 3, 7.2],
      [-5.4, 11, 7.6],
      [-6.4, 18, 6],
      [-5, 21.5, 1],
      [0, 22, -3],
      [5, 21.5, 1],
      [6.4, 18, 6],
      [5.6, 12, 7.6],
      [5.8, 5, 7.4],
    ].map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z)),
  );
  const drape = new Mesh(
    track(new TubeGeometry(curve, 48, 0.85, 4, false)),
    track(new MeshStandardMaterial({ map: tape, roughness: 0.7 })),
  );
  drape.name = 'neck-tape';
  const hang = new Group();
  hang.add(drape);
  fox.body.add(hang);
  return { hang };
}

/** A flat ribbon whose middle line runs through `points`, facing the viewer. Rewritten each frame. */
function ribbon(track: Track, n: number, width: number, mat: Material) {
  const pos = new Float32Array((n + 1) * 2 * 3);
  const uv = new Float32Array((n + 1) * 2 * 2);
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    uv.set([(i / n) * 6, 1, (i / n) * 6, 0], i * 4);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = track(new BufferGeometry());
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new Mesh(geo, mat);
  return {
    mesh,
    set(i: number, x: number, y: number, z: number) {
      pos.set([x, y + width / 2, z, x, y - width / 2, z], i * 6);
    },
    done() {
      (geo.attributes.position as BufferAttribute).needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    },
  };
}

/** The size tag: a white card with the new size written on it in the accent's ink. */
function tagTexture(track: Track, label: string, ink: Color) {
  return canvasTexture(track, 160, 56, (g) => {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, 160, 56);
    g.fillStyle = `#${ink.getHexString()}`;
    g.font = '700 26px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 74, 30, 132);
    g.strokeStyle = `#${ink.getHexString()}`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(146, 28, 5, 0, Math.PI * 2);
    g.stroke();
  }).tex;
}

/** Builds the resize scene's 3D cast and returns its per-frame update. */
export function tailorPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const aspect = ctx.aspect ?? 4 / 5;
  const box = pattern3D(aspect);
  const flat = (color: Color | string, extra = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra }));
  const ink = ctx.accent.clone().lerp(INK, 0.55);

  // The tailor's table: top, apron and legs.
  const wood = flat('#b5835a');
  const woodDark = flat('#7d5638');
  const tableDepth = TABLE_3D.front - TABLE_3D.back;
  const tableMidZ = (TABLE_3D.front + TABLE_3D.back) / 2;
  const top = new Mesh(track(new BoxGeometry(TABLE_3D.w, 6, tableDepth)), wood);
  top.position.set(TABLE_3D.x + TABLE_3D.w / 2, -(TABLE_3D.top + 3), tableMidZ);
  const apron = new Mesh(track(new BoxGeometry(TABLE_3D.w - 10, 7, 2)), woodDark);
  apron.position.set(TABLE_3D.x + TABLE_3D.w / 2, -(TABLE_3D.top + 9.5), TABLE_3D.front - 3);
  ctx.scene.add(top, apron);
  for (const x of [TABLE_3D.x + 6, TABLE_3D.x + TABLE_3D.w - 6]) {
    for (const z of [TABLE_3D.front - 4, TABLE_3D.back + 4]) {
      const legH = FLOOR_Y - TABLE_3D.top - 6;
      const leg = new Mesh(track(new BoxGeometry(5, legH, 5)), woodDark);
      leg.position.set(x, -(TABLE_3D.top + 6 + legH / 2), z);
      ctx.scene.add(leg);
    }
  }
  // A ledge on the table that the board's bottom edge rests against.
  const ledge = new Mesh(track(new BoxGeometry(BOARD_3D.w + 4, 3, 3)), woodDark);
  ledge.position.set(BOARD_3D.x + BOARD_3D.w / 2, -(TABLE_3D.top - 1.5), BOARD_3D.z + 2.5);
  ctx.scene.add(ledge);

  // The low step Pip stands on, with plank lines on its front.
  const stepH = FLOOR_Y - STEP_3D.top;
  const step = new Mesh(track(new BoxGeometry(STEP_3D.w, stepH, STEP_3D.d)), flat('#c99a6b'));
  step.position.set(STEP_3D.x + STEP_3D.w / 2, -(STEP_3D.top + stepH / 2), STEP_3D.z);
  ctx.scene.add(step);
  for (const k of [0.33, 0.66]) {
    const line = new Mesh(track(new BoxGeometry(STEP_3D.w, 0.5, 0.3)), woodDark);
    line.position.set(
      STEP_3D.x + STEP_3D.w / 2,
      -(STEP_3D.top + stepH * k),
      STEP_3D.z + STEP_3D.d / 2 + 0.1,
    );
    ctx.scene.add(line);
  }

  // The board, in its own frame: x as drawn, y up from its bottom edge, z out of the mat.
  const board = new Group();
  board.name = 'cutting-board';
  board.position.set(0, -BOARD_3D.bottom, BOARD_3D.z);
  board.rotation.x = -BOARD_3D.lean;
  ctx.scene.add(board);
  const local = (x: number, y: number, off = 0) => new Vector3(x, BOARD_3D.bottom - y, off);
  const backing = new Mesh(track(new BoxGeometry(BOARD_3D.w, BOARD_3D.h, 2.4)), flat('#24453f'));
  backing.position.set(BOARD_3D.x + BOARD_3D.w / 2, BOARD_3D.h / 2, -1.25);
  const mat = new Mesh(
    track(new PlaneGeometry(BOARD_3D.w - 3, BOARD_3D.h - 3)),
    track(new MeshStandardMaterial({ map: matTexture(track), roughness: 0.9 })),
  );
  mat.position.set(BOARD_3D.x + BOARD_3D.w / 2, BOARD_3D.h / 2, 0.02);
  board.add(backing, mat);

  // The photo, cut up front: the piece inside the pattern and the four offcuts round it.
  const photoMat = track(
    new MeshStandardMaterial({
      map: photoTexture(track, ctx.thumbs[0], ctx.accent),
      roughness: 0.6,
      side: DoubleSide,
    }),
  );
  const pieceGroup = new Group();
  pieceGroup.name = 'cut-piece';
  const pieceHome = local(box.x + box.w / 2, box.y + box.h / 2, 0.25);
  pieceGroup.position.copy(pieceHome);
  const piece = photoPart(track, box, photoMat);
  pieceGroup.add(piece);
  board.add(pieceGroup);
  // An accent frame round the piece once it lifts off.
  const frameMat = flat(ctx.accent);
  const frame = new Group();
  [
    [box.w + 2.4, 1.2, 0, box.h / 2 + 0.6],
    [box.w + 2.4, 1.2, 0, -box.h / 2 - 0.6],
    [1.2, box.h, -box.w / 2 - 0.6, 0],
    [1.2, box.h, box.w / 2 + 0.6, 0],
  ].forEach(([w = 1, h = 1, x = 0, y = 0]) => {
    const bar = new Mesh(track(new BoxGeometry(w, h, 0.8)), frameMat);
    bar.position.set(x, y, 0.2);
    frame.add(bar);
  });
  frame.visible = false;
  pieceGroup.add(frame);

  const P = PHOTO_3D;
  const strips: { r: Box; hinge: Vector3; axis: 'x' | 'y'; sign: number }[] = [
    {
      r: { x: P.x, y: P.y, w: P.w, h: box.y - P.y },
      hinge: local(P.x + P.w / 2, box.y),
      axis: 'x',
      sign: 1,
    },
    {
      r: { x: box.x + box.w, y: box.y, w: P.x + P.w - box.x - box.w, h: box.h },
      hinge: local(box.x + box.w, box.y + box.h / 2),
      axis: 'y',
      sign: -1,
    },
    {
      r: { x: P.x, y: box.y + box.h, w: P.w, h: P.y + P.h - box.y - box.h },
      hinge: local(P.x + P.w / 2, box.y + box.h),
      axis: 'x',
      sign: -1,
    },
    {
      r: { x: P.x, y: box.y, w: box.x - P.x, h: box.h },
      hinge: local(box.x, box.y + box.h / 2),
      axis: 'y',
      sign: 1,
    },
  ];
  const pinHead = flat('#ff6b8b');
  const pinSteel = flat('#d9d4ea');
  const offcuts = strips.map((s, i) => {
    const g = new Group();
    g.name = `offcut-${i}`;
    g.position.copy(s.hinge).setZ(0.2);
    const mesh = photoPart(track, s.r, photoMat);
    const c = local(s.r.x + s.r.w / 2, s.r.y + s.r.h / 2);
    mesh.position.set(c.x - s.hinge.x, c.y - s.hinge.y, 0);
    g.add(mesh);
    // The top and bottom offcuts carry the pins that hold the photo to the mat.
    if (s.axis === 'x') {
      const y = s.sign > 0 ? P.y + 3.5 : P.y + P.h - 3.5;
      for (const x of [P.x + 3.5, P.x + P.w - 3.5]) {
        const at = local(x, y);
        const pin = new Group();
        const head = new Mesh(
          track(new SphereGeometry(1.4, 8, 6)),
          i === 0 ? pinHead : flat('#ffc857'),
        );
        head.position.z = 2.2;
        const shaft = new Mesh(track(new CylinderGeometry(0.2, 0.2, 2.4, 4)), pinSteel);
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 1;
        pin.add(head, shaft);
        pin.position.set(at.x - s.hinge.x, at.y - s.hinge.y, 0);
        g.add(pin);
      }
    }
    board.add(g);
    return { g, ...s, home: g.position.clone() };
  });

  // Chalk and cut lines over the photo, redrawn as the cut goes on.
  const overlay = canvasTexture(track, P.w * PX, P.h * PX, () => {});
  const overlayMesh = new Mesh(
    track(new PlaneGeometry(P.w, P.h)),
    track(
      new MeshStandardMaterial({
        map: overlay.tex,
        transparent: true,
        roughness: 0.8,
        depthWrite: false,
      }),
    ),
  );
  overlayMesh.name = 'cut-lines';
  overlayMesh.position.copy(local(P.x + P.w / 2, P.y + P.h / 2, 0.45));
  board.add(overlayMesh);
  const corners = [
    [box.x, box.y],
    [box.x + box.w, box.y],
    [box.x + box.w, box.y + box.h],
    [box.x, box.y + box.h],
  ].map(([x = 0, y = 0]) => [(x - P.x) * PX, (y - P.y) * PX] as const);
  const outline = (g: CanvasRenderingContext2D) => {
    g.beginPath();
    corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  let drawnCut = -1;
  const drawCut = (share: number) => {
    const g = overlay.g;
    const key = Math.round(share * 400);
    if (!g || key === drawnCut) return;
    drawnCut = key;
    g.clearRect(0, 0, overlay.canvas.width, overlay.canvas.height);
    g.setLineDash([3 * PX, 2.4 * PX]);
    g.lineWidth = 2.2 * PX;
    g.strokeStyle = 'rgba(27,16,51,0.35)';
    outline(g);
    g.stroke();
    g.lineWidth = 1.1 * PX;
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    outline(g);
    g.stroke();
    g.setLineDash([]);
    overlay.tex.needsUpdate = true;
    if (share <= 0) return;
    // The cut so far: a dark kerf with a bright paper edge, clockwise from the top left.
    const perimeter = 2 * (box.w + box.h) * PX;
    const trace = () => {
      let left = share * perimeter;
      g.beginPath();
      g.moveTo(corners[0]?.[0] ?? 0, corners[0]?.[1] ?? 0);
      for (let i = 0; i < 4 && left > 0; i++) {
        const [ax, ay] = corners[i] ?? [0, 0];
        const [bx, by] = corners[(i + 1) % 4] ?? [0, 0];
        const len = Math.hypot(bx - ax, by - ay);
        const k = Math.min(1, left / len);
        g.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
        left -= len;
      }
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 3.4 * PX;
    g.strokeStyle = 'rgba(27,16,51,0.6)';
    trace();
    g.stroke();
    g.lineWidth = 1.5 * PX;
    g.strokeStyle = '#ffffff';
    trace();
    g.stroke();
  };
  drawCut(0);

  // The size tag, hanging from the piece's top right corner by a string.
  const tagPivot = new Group();
  tagPivot.name = 'size-tag';
  tagPivot.position.set(box.w / 2 - 2, box.h / 2 - 1, 0.8);
  if (ctx.label) {
    const string = new Mesh(track(new CylinderGeometry(0.18, 0.18, 9, 4)), flat('#f5f5ff'));
    string.position.y = -4.5;
    const card = new Mesh(
      track(new PlaneGeometry(26, 9)),
      track(
        new MeshStandardMaterial({
          map: tagTexture(track, ctx.label, ink),
          roughness: 0.7,
          side: DoubleSide,
        }),
      ),
    );
    card.position.set(10, -12, 0.3);
    card.rotation.z = 0.12;
    tagPivot.add(string, card);
  }
  tagPivot.visible = false;
  pieceGroup.add(tagPivot);

  // A wooden spool of thread at the back of the table, with a needle stuck in the top.
  const spool = new Group();
  spool.name = 'spool';
  const thread = new Mesh(
    track(new CylinderGeometry(5.4, 5.4, 11, 14)),
    flat(ctx.accent.clone().lerp(PAPER, 0.1)),
  );
  thread.position.y = 7.5;
  for (const y of [1, 14]) {
    const flange = new Mesh(track(new CylinderGeometry(7, 7, 2, 14)), wood);
    flange.position.y = y;
    spool.add(flange);
  }
  const needle = new Mesh(track(new CylinderGeometry(0.25, 0.1, 12, 4)), pinSteel);
  needle.position.set(1.5, 19, 0);
  needle.rotation.z = -0.3;
  spool.add(thread, needle);
  spool.position.set(162, -TABLE_3D.top, -22);
  ctx.scene.add(spool);

  // The tape measure hanging over the table's front edge, held taut by the helper.
  const tapeMat = track(
    new MeshStandardMaterial({ map: tapeTexture(track), roughness: 0.7, side: DoubleSide }),
  );
  const TAPE_N = 24;
  const tapeBand = ribbon(track, TAPE_N, 3.6, tapeMat);
  tapeBand.mesh.name = 'table-tape';
  ctx.scene.add(tapeBand.mesh);

  // Paper snippets fluttering down from the cut, and the finale's sparkles.
  const snippets = buildPoints(SNIPPETS, 2.4, PAPER.clone(), track, false);
  snippets.mat.blending = NormalBlending;
  ctx.scene.add(snippets.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  // Pip, the shears in its right paw and the chalk in its left.
  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  const { hang } = dressTailor(fox, track);
  const shears = buildShears(ctx.accent, track);
  fox.gripR.add(shears.tool.group);
  const chalk = new Mesh(track(new CylinderGeometry(3, 3, 1.2, 3)), flat('#f2eefc'));
  chalk.rotation.set(Math.PI / 2, 0, 0);
  chalk.position.set(0, -1.5, 0);
  fox.gripL.add(chalk);

  const target = new Vector3();
  const shoulder = new Vector3();
  const tmp = new Vector3();
  const tipW = new Vector3();
  const facing = new Vector3();
  const turn = new Quaternion();
  let x = TAILOR_HOME;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let swing = 0;
  let swingV = 0;

  return {
    update(progress, t, dt) {
      const p = safe(progress);
      const finale = p >= 1;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = tailorFinale(Math.max(0, finaleFor));
      if (!finale) from = null;
      const cut = cutAt(p, aspect);

      // Shuffle along the step to keep the cut in reach, then go home for the finale.
      const goal = finale ? TAILOR_HOME : standFor(cut.x);
      const before = x;
      x = follow(x, goal, finale ? 4 : 10, dt);
      if (!finale) x = Math.min(goal + 3, Math.max(goal - 3, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, STEP_3D.top - beats.hop * 7, TAILOR_Z));
      fox.root.rotation.y = TAILOR_TURN * (1 - 0.7 * beats.cheer);
      aliveness(fox, t, walked, speed);
      fox.body.rotation.x = finale ? 0.12 * (1 - beats.cheer) : 0.14;
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: the shears' tips on the cut, then away from the board and snipping the air.
      fox.armR.getWorldPosition(shoulder);
      if (!finale) {
        onBoard(cut.x, cut.y, 0.8, target);
        shears.open(snipAt(t));
      } else {
        const end = cutAt(1, aspect);
        onBoard(end.x, end.y, 0.8, tmp);
        onBoard(end.x + AWAY.dx, end.y + AWAY.dy, AWAY.off, target);
        target.lerpVectors(tmp, target, beats.close);
        const snip =
          beats.snips > 0 && beats.snips < 1 ? Math.abs(Math.sin(beats.snips * Math.PI * 2)) : 0;
        shears.open(beats.close < 1 ? (1 - beats.close) * 0.4 : snip);
      }
      const grip = shearsGrip(shoulder, target);
      shears.tool.group.rotation.y = 0;
      reachWithTip(fox, 'R', shears.tool, target, grip.aim);
      // Twist the shears about their length so the blades open toward the viewer, not edge-on.
      fox.gripR.getWorldQuaternion(turn).invert();
      facing.set(0, 0, 1).applyQuaternion(turn);
      shears.tool.group.rotation.y = Math.atan2(facing.x, facing.z);
      // Left paw: the chalk held by the chest.
      holdAt(fox, 'L', CHALK_HOME, tmp.set(0.2, -1, 0.4));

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

      // Pip peers at the cut over its spectacles, then looks out, beaming.
      if (!finale || beats.cheer === 0) {
        const look = finale ? { x: box.x + box.w / 2, y: box.y } : cut;
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.25, -(look.y - 95) / 110)),
          Math.max(-0.3, Math.min(0.5, (look.x - x) / 120)),
          Math.sin(t * 2) * 0.03,
        );
      } else fox.head.rotation.set(-0.08, -0.2, Math.sin(t * 6) * 0.08);
      const perk = finale ? 0.2 * beats.cheer : 0.05 * snipAt(t);
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;
      hang.rotation.z = Math.sin(walked * 0.16) * 0.05 + Math.sin(t * 1.7) * 0.02;

      // The cut line and the offcuts: each finished side's offcut curls off the mat, then all drop away.
      drawCut(finale ? 1 : p);
      overlayMesh.visible = !finale || beats.drop < 0.05;
      const sides = sidesCut(p, aspect);
      offcuts.forEach((o, i) => {
        const done = sides[i] ?? 0;
        const curl = 0.22 * done * done + Math.sin(t * 3 + i * 1.3) * 0.03 * done;
        const fall = finale ? beats.drop : 0;
        o.g.visible = fall < 1;
        o.g.position.copy(o.home);
        o.g.position.y -= 80 * fall * fall;
        o.g.position.z += 22 * fall;
        const tumble = fall * (i % 2 ? 2.4 : -2.1);
        o.g.rotation.set(0, 0, 0);
        if (o.axis === 'x') o.g.rotation.x = o.sign * (curl + fall * 0.9);
        else o.g.rotation.y = o.sign * (curl + fall * 0.9);
        o.g.rotation.z = tumble;
      });

      // The piece floats off the board, turns to the viewer and gets its frame and tag.
      const lift = finale ? beats.lift : 0;
      pieceGroup.position.copy(pieceHome);
      pieceGroup.position.y += 8 * lift + Math.sin(t * 2.2) * 0.8 * lift;
      pieceGroup.position.z += 28 * lift;
      pieceGroup.rotation.set(BOARD_3D.lean * lift, 0, Math.sin(t * 1.6) * 0.03 * lift);
      pieceGroup.scale.setScalar(1 + 0.08 * lift);
      frame.visible = lift > 0.05;
      tagPivot.visible = finale && beats.tag > 0 && !!ctx.label;
      if (tagPivot.visible) {
        if (beats.tag < 1) {
          swing = -1.1 * (1 - beats.tag);
          swingV = 2.5;
        } else {
          const step = Math.min(dt, 1 / 30);
          swingV += (-swing * 40 - swingV * 2.6) * step;
          swing += swingV * step;
        }
        tagPivot.rotation.z = swing;
        tagPivot.scale.setScalar(Math.min(1, beats.tag * 1.6));
      } else {
        swing = 0;
        swingV = 0;
      }

      // The tape over the table's front edge, sagging a little as the helper tugs it.
      const tug = Math.sin(t * Math.PI * 2 * 0.7) * 1.2;
      for (let i = 0; i <= TAPE_N; i++) {
        const k = i / TAPE_N;
        const ax = 180 + tug;
        const tx = ax + (292 - ax) * k;
        const ty = 146 * (1 - k) * (1 - k) + 2 * (1 - k) * k * (162 - tug) + 152 * k * k;
        tapeBand.set(i, tx, -ty, TABLE_3D.front + 1.2 + Math.sin(k * Math.PI) * 0.8);
      }
      tapeBand.done();

      // Snippets flutter down from the cut while the shears work.
      shears.tool.tip.getWorldPosition(tipW);
      snippets.points.visible = !finale;
      for (let i = 0; i < SNIPPETS; i++) {
        const k = (t * 0.9 + hash(i)) % 1;
        const drift = (hash(i + 30) - 0.5) * 14;
        snippets.set(
          i,
          tipW.x + drift * k + Math.sin(t * 5 + i) * 1.5 * k,
          tipW.y - k * k * 46 + Math.sin(k * 9 + i) * 1.2,
          tipW.z + 2 + k * 10 * hash(i + 60),
        );
      }
      snippets.mat.opacity = 0.85;
      snippets.done();

      // Finale sparkles round the floating piece.
      sparks.points.visible = finale && beats.lift > 0.3;
      if (sparks.points.visible) {
        pieceGroup.getWorldPosition(tmp);
        const age = finaleFor - 0.5;
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 40) * Math.PI * 2;
          const r = 10 + Math.min(1, age * 1.5) * (box.w * 0.4 + hash(i + 60) * 16);
          const rise = ((age * 0.45 + hash(i + 80)) % 1) * 10;
          sparks.set(i, tmp.x + Math.cos(a) * r, tmp.y + Math.sin(a) * r * 0.75 + rise, tmp.z + 6);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
