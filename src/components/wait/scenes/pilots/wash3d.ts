/*
 * Convert scene in 3D. A front-loading washing machine stands on the floor
 * with a washing line beside it. Pip tosses the user's photo through the
 * open door, steps over to catch the handle and pulls the door shut, then
 * holds it shut while the machine shimmies: behind the domed glass the drum
 * turns, the photo tumbles in sloshing water whose colour drifts from soapy
 * blue to the tool colour, foam rides the surface, bubbles rise, and the
 * photo slowly takes on its new colours. The ring of lights round the door
 * fills with the real progress and the dial turns. Pip fidgets with a
 * clothes peg in its other paw. Finale: the water drains, Pip pulls the door
 * open and it swings wide, suds spill out, the recoloured photo flies onto
 * the line (dripping) where a peg pops on, Pip throws its own peg to clip
 * the other corner, then cheers among sparkles. The numbers live in
 * washPlan.ts.
 */
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  Path,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferAttribute,
  type Material,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, throwArm, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld, reach } from '../../../pip3d/reach';
import { buildPoints, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BOX,
  DEPTH,
  DOOR,
  FLOOR_Y,
  FRONT,
  HANDLE_X,
  HINGE_X,
  LIGHTS,
  LINE,
  PANEL_H,
  PEG_X,
  PHOTO,
  REACHED,
  WASH_SCALE as S,
  WASH_TURN,
  doorAngle,
  flightAt,
  lineDip,
  litAt,
  pipSpot,
  recolourAt,
  safe,
  shakeAt,
  smooth,
  surfaceAt,
  tintAt,
  tumbleAt,
  washAct,
  washFinale,
  waterAt,
  drumAngle,
} from './washPlan';

const INK = new Color('#1b1633');
const BODY = new Color('#eeeaf8');
const BODY_SHADE = new Color('#cdc6e4');
const SOAP = new Color('#5b6ee1');
const SUNSHINE = new Color('#ffc857');
/** The drum's inside radius, and how deep it goes behind the front. */
const DRUM_R = DOOR.glass + 1.5;
const DRUM_DEEP = 28;
/** Where the photo tumbles, and the water's front and back faces (z). */
const PHOTO_Z = FRONT - 9;
const WATER_Z = FRONT - 1.5;
/** The washing line hangs this far back, so the door swings in front of it. */
const LINE_Z = -2;
const FOAM = 12;
const BUBBLES = 16;
const SOAP_BUBBLES = 8;
const PUFF = 20;
const DRIPS = 6;
const SPARKS = 16;
/** The peg's jaw length in Pip's model units. */
const JAW = 5;

/** Little sky, hill and sun picture for when there is no photo, as in the flat scene. */
function drawLandscape(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  g.fillStyle = '#4cc9f0';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#ffc857';
  g.beginPath();
  g.arc(x + w * 0.72, y + h * 0.28, h * 0.14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3ddc97';
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x + w * 0.3, y + h * 0.5);
  g.lineTo(x + w * 0.48, y + h * 0.68);
  g.lineTo(x + w * 0.7, y + h * 0.4);
  g.lineTo(x + w, y + h);
  g.fill();
}

/**
 * The photo as a framed print. With `recolour` set it comes out of the wash:
 * the picture washed over in that colour (a hue blend), in a frame of it.
 */
function photoTexture(url: string | undefined, track: Track, recolour?: Color) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 72;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  const pad = 7;
  const iw = c.width - pad * 2;
  const ih = c.height - pad * 2;
  const paint = (img?: HTMLImageElement) => {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = recolour ? `#${recolour.getHexString()}` : '#fbf9ff';
    g.fillRect(0, 0, c.width, c.height);
    if (img) {
      const w = img.naturalWidth || iw;
      const h = img.naturalHeight || ih;
      const scale = Math.max(iw / w, ih / h);
      g.save();
      g.beginPath();
      g.rect(pad, pad, iw, ih);
      g.clip();
      g.drawImage(
        img,
        pad + (iw - w * scale) / 2,
        pad + (ih - h * scale) / 2,
        w * scale,
        h * scale,
      );
      g.restore();
    } else drawLandscape(g, pad, pad, iw, ih);
    if (recolour) {
      // Same picture, new colours: a hue blend in the tool colour, then a little extra glow.
      g.globalCompositeOperation = 'color';
      g.globalAlpha = 0.6;
      g.fillStyle = `#${recolour.getHexString()}`;
      g.fillRect(pad, pad, iw, ih);
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = 0.35;
      g.fillStyle = '#ffffff';
      g.fillRect(pad, pad, iw, ih);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
    tex.needsUpdate = true;
  };
  paint();
  if (url) {
    const img = new Image();
    img.onload = () => paint(img);
    img.src = url;
  }
  return tex;
}

/** A small label: the new format in bold, for the machine's screen and the tag. */
function labelTexture(text: string, fg: string, bg: string, track: Track) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 36;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text.slice(0, 5), c.width / 2, c.height / 2 + 1);
  return tex;
}

/** The drum's back wall: dark steel with rings of little holes. */
function drumBackTexture(track: Track) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  g.fillStyle = '#3a3358';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#221c3d';
  for (let ring = 1; ring <= 4; ring++) {
    const n = ring * 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring;
      g.beginPath();
      g.arc(64 + Math.cos(a) * ring * 13, 64 + Math.sin(a) * ring * 13, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  return tex;
}

/** A thin box stretched between two points each frame (the line's cord). */
function cordPiece(mat: Material, track: Track) {
  const geo = track(new BoxGeometry(0.7, 0.7, 1));
  const mesh = new Mesh(geo, mat);
  return {
    mesh,
    set(a: Vector3, b: Vector3) {
      mesh.position.lerpVectors(a, b, 0.5);
      mesh.scale.z = Math.max(0.01, a.distanceTo(b));
      mesh.lookAt(b);
    },
  };
}

/** A wooden clothes peg hinged at its spring; jaws point down from the origin. */
function buildPeg(track: Track, wood: Material, steel: Material) {
  const peg = new Group();
  const jaws = [-1, 1].map((side) => {
    const jaw = new Group();
    const leg = new Mesh(track(new BoxGeometry(1.3, JAW, 0.9)), wood);
    leg.position.y = -JAW / 2 + 1.2;
    jaw.add(leg);
    jaw.position.z = side * 0.5;
    peg.add(jaw);
    return { jaw, side };
  });
  const spring = new Mesh(track(new TorusGeometry(0.8, 0.22, 5, 10)), steel);
  spring.rotation.y = Math.PI / 2;
  spring.position.y = -0.3;
  peg.add(spring);
  return {
    peg,
    /** Opens the jaws by this angle (radians). */
    open(a: number) {
      jaws.forEach(({ jaw, side }) => {
        jaw.rotation.x = side * a;
      });
    },
  };
}

/** The washing machine: cabinet with a porthole, drum, panel, lights and the door. */
function buildMachine(ctx: PilotContext, label: string) {
  const { track } = ctx;
  const machine = new Group();
  machine.name = 'washer';
  const body = track(new MeshStandardMaterial({ color: BODY, roughness: 0.55, flatShading: true }));
  const shade = track(new MeshStandardMaterial({ color: BODY_SHADE, roughness: 0.6 }));
  const ink = track(new MeshStandardMaterial({ color: INK, roughness: 0.5 }));
  const chrome = track(
    new MeshStandardMaterial({ color: '#c4bedc', roughness: 0.25, metalness: 0.75 }),
  );

  // Cabinet: a rounded box with the porthole cut through its front.
  const r = 7;
  const x0 = BOX.x;
  const x1 = BOX.x + BOX.w;
  const y0 = -(BOX.y + BOX.h);
  const y1 = -BOX.y;
  const shape = new Shape();
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  const hole = new Path();
  hole.absarc(DOOR.cx, -DOOR.cy, DRUM_R + 0.5, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const cabinet = new Mesh(
    track(new ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, curveSegments: 20 })),
    body,
  );
  cabinet.position.z = FRONT - DEPTH;
  machine.add(cabinet);

  // Feet, the panel's seam and a chrome rim round the porthole.
  [BOX.x + 10, BOX.x + BOX.w - 10].forEach((x) => {
    const foot = new Mesh(track(new BoxGeometry(9, 3, 8)), ink);
    foot.position.set(x, -(BOX.y + BOX.h + 1), FRONT - 6);
    machine.add(foot);
  });
  const seam = new Mesh(track(new BoxGeometry(BOX.w - 8, 1.1, 0.4)), shade);
  seam.position.set(BOX.x + BOX.w / 2, -(BOX.y + PANEL_H), FRONT + 0.2);
  machine.add(seam);
  const rim = new Mesh(track(new TorusGeometry(DRUM_R + 1, 1.2, 6, 32)), shade);
  rim.position.set(DOOR.cx, -DOOR.cy, FRONT);
  machine.add(rim);

  // The panel: a screen naming the new format, two lights and a dial.
  const screen = new Mesh(
    track(new PlaneGeometry(30, 10)),
    track(
      new MeshBasicMaterial({
        map: labelTexture(label, `#${ctx.accent.getHexString()}`, '#1b1633', track),
      }),
    ),
  );
  screen.name = 'screen';
  screen.position.set(BOX.x + 23, -(BOX.y + 9), FRONT + 0.3);
  machine.add(screen);
  const lampMat = (c: string) => track(new MeshStandardMaterial({ color: c, roughness: 0.4 }));
  const offLamp = lampMat('#b3acd0');
  const mint = lampMat('#3ddc97');
  const coral = lampMat('#ff6b8b');
  mint.emissive = new Color('#3ddc97');
  coral.emissive = new Color('#ff6b8b');
  const lampGeo = track(new SphereGeometry(1.8, 8, 6));
  const doneLamp = new Mesh(lampGeo, offLamp);
  doneLamp.position.set(BOX.x + 46, -(BOX.y + 9), FRONT + 0.6);
  const busyLamp = new Mesh(lampGeo, coral);
  busyLamp.position.set(BOX.x + 52, -(BOX.y + 9), FRONT + 0.6);
  machine.add(doneLamp, busyLamp);
  const dial = new Group();
  dial.name = 'dial';
  const knob = new Mesh(
    track(new CylinderGeometry(5.5, 5.8, 2.4, 16)),
    track(new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.35 })),
  );
  knob.rotation.x = Math.PI / 2;
  const pointer = new Mesh(track(new BoxGeometry(1.3, 4.2, 0.6)), ink);
  pointer.position.set(0, 2.2, 1.3);
  dial.add(knob, pointer);
  dial.position.set(BOX.x + 68, -(BOX.y + 9), FRONT + 1.2);
  machine.add(dial);

  // Progress lights round the porthole, clockwise from the top.
  const lightOff = lampMat(`#${BODY_SHADE.getHexString()}`);
  const lightOn = track(
    new MeshStandardMaterial({ color: ctx.accent, emissive: ctx.accent, roughness: 0.4 }),
  );
  const lightGeo = track(new SphereGeometry(1.3, 8, 6));
  const lights = Array.from({ length: LIGHTS }, (_, i) => {
    const a = (i / LIGHTS) * Math.PI * 2 - Math.PI / 2;
    const rr = DOOR.r + 4.5;
    const m = new Mesh(lightGeo, lightOff);
    m.position.set(DOOR.cx + Math.cos(a) * rr, -(DOOR.cy + Math.sin(a) * rr), FRONT + 0.5);
    machine.add(m);
    return m;
  });

  // The drum: a dark steel tube behind the porthole, its back wall and three paddles that turn.
  const steel = track(
    new MeshStandardMaterial({
      color: '#3a3358',
      roughness: 0.4,
      metalness: 0.6,
      side: DoubleSide,
    }),
  );
  const tube = new Mesh(track(new CylinderGeometry(DRUM_R, DRUM_R, DRUM_DEEP, 32, 1, true)), steel);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(DOOR.cx, -DOOR.cy, FRONT - DRUM_DEEP / 2 - 0.3);
  machine.add(tube);
  const spin = new Group();
  spin.name = 'drum';
  spin.position.set(DOOR.cx, -DOOR.cy, 0);
  machine.add(spin);
  const back = new Mesh(
    track(new CircleGeometry(DRUM_R, 32)),
    track(new MeshStandardMaterial({ map: drumBackTexture(track), roughness: 0.5 })),
  );
  back.position.z = FRONT - DRUM_DEEP;
  spin.add(back);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const paddle = new Mesh(track(new BoxGeometry(3, 4, DRUM_DEEP - 4)), chrome);
    paddle.position.set(
      Math.cos(a) * (DRUM_R - 2),
      Math.sin(a) * (DRUM_R - 2),
      FRONT - DRUM_DEEP / 2,
    );
    paddle.rotation.z = a + Math.PI / 2;
    spin.add(paddle);
  }

  // The door, hinged on the right: chrome ring, domed glass with a shine, the handle.
  const door = new Group();
  door.name = 'door';
  door.position.set(HINGE_X, -DOOR.cy, FRONT + 1);
  machine.add(door);
  const dx = DOOR.cx - HINGE_X;
  const ring = new Mesh(track(new TorusGeometry(DOOR.glass + 3.5, 2.6, 8, 36)), chrome);
  ring.position.x = dx;
  const R = 45;
  const cap = Math.asin(DOOR.glass / R);
  const glassGeo = track(new SphereGeometry(R, 32, 6, 0, Math.PI * 2, 0, cap));
  glassGeo.rotateX(Math.PI / 2);
  const glass = new Mesh(
    glassGeo,
    track(
      new MeshPhysicalMaterial({
        color: '#dff3ff',
        roughness: 0.05,
        metalness: 0,
        clearcoat: 1,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    ),
  );
  glass.position.set(dx, 0, -R * Math.cos(cap));
  glass.renderOrder = 3;
  const shine = new Mesh(
    track(new TorusGeometry(DOOR.glass - 5, 0.7, 4, 16, 1.1)),
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    ),
  );
  shine.position.set(dx, 0, 4.4);
  shine.rotation.z = Math.PI * 0.55;
  shine.renderOrder = 4;
  const handle = new Mesh(track(new BoxGeometry(4, 12, 3)), chrome);
  handle.position.set(HANDLE_X - HINGE_X, 0, 2);
  const grip = new Object3D();
  grip.name = 'handle';
  grip.position.set(HANDLE_X - HINGE_X - 1, 0, 4.5);
  const hingeBlock = new Mesh(track(new BoxGeometry(3, 14, 3)), shade);
  hingeBlock.position.set(-1.5, 0, -0.5);
  door.add(ring, glass, shine, handle, grip, hingeBlock);

  return {
    machine,
    door,
    grip,
    spin,
    lights,
    lightOn,
    lightOff,
    dial,
    doneLamp,
    busyLamp,
    mint,
    coral,
    offLamp,
  };
}

/** The line: two posts, a cord in four pieces that sags and bounces, and a sock already drying. */
function buildLine(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'washing-line';
  const post = track(
    new MeshStandardMaterial({ color: '#6c6590', roughness: 0.7, flatShading: true }),
  );
  [LINE.x1, LINE.x2].forEach((x) => {
    const h = FLOOR_Y - LINE.y + 4;
    const m = new Mesh(track(new CylinderGeometry(1.6, 1.9, h, 6)), post);
    m.position.set(x, -(LINE.y - 4 + h / 2), LINE_Z);
    const cap = new Mesh(track(new SphereGeometry(2.2, 6, 4)), post);
    cap.position.set(x, -(LINE.y - 4), LINE_Z);
    group.add(m, cap);
  });
  const cordMat = track(new MeshStandardMaterial({ color: '#a39cc2', roughness: 0.8 }));
  const pieces = Array.from({ length: 4 }, () => {
    const piece = cordPiece(cordMat, track);
    group.add(piece.mesh);
    return piece;
  });
  const sock = new Group();
  const wool = track(
    new MeshStandardMaterial({ color: SUNSHINE, roughness: 0.9, flatShading: true }),
  );
  const leg = new Mesh(track(new BoxGeometry(5, 9, 1.6)), wool);
  leg.position.y = -4.5;
  const foot = new Mesh(track(new BoxGeometry(7, 4, 1.6)), wool);
  foot.position.set(1.5, -10, 0);
  const pegMat = track(new MeshStandardMaterial({ color: '#e8e4f5', roughness: 0.6 }));
  const peg = new Mesh(track(new BoxGeometry(1.6, 4, 1.4)), pegMat);
  peg.position.y = 0.5;
  sock.add(leg, foot, peg);
  sock.rotation.z = 0.1;
  group.add(sock);
  const a = new Vector3();
  const b = new Vector3();
  /** The cord's point at u (0..1 along it) with the middle dipped by `dip`, like the flat curve. */
  const at = (u: number, dip: number, out: Vector3) => {
    const x = LINE.x1 + (LINE.x2 - LINE.x1) * u;
    const y = LINE.y + 2 * dip * 2 * u * (1 - u);
    return out.set(x, -y, LINE_Z);
  };
  return {
    group,
    at,
    /** Redraws the cord for this dip and hangs the sock on it. */
    set(dip: number, t: number) {
      pieces.forEach((piece, i) => {
        piece.set(at(i / 4, dip, a), at((i + 1) / 4, dip, b));
      });
      at(12 / (LINE.x2 - LINE.x1), dip, a);
      sock.position.copy(a);
      sock.rotation.z = 0.1 + Math.sin(t * 1.7) * 0.05;
    },
  };
}

/** Builds the Convert scene's 3D cast and returns its per-frame update. */
export function washPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const label = ctx.label ?? 'JPG';
  const m = buildMachine(ctx, label);
  ctx.scene.add(m.machine);
  const line = buildLine(ctx);
  ctx.scene.add(line.group);

  // Water: a disc whose top is pressed flat onto the moving surface each frame, front and back.
  const waterMat = track(
    new MeshStandardMaterial({
      color: SOAP.clone(),
      emissive: SOAP.clone(),
      emissiveIntensity: 0.25,
      roughness: 0.2,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const backWaterMat = waterMat.clone();
  track(backWaterMat);
  backWaterMat.opacity = 0.6;
  const waterGeo = track(new CircleGeometry(DRUM_R - 0.6, 48));
  const base = Float32Array.from((waterGeo.attributes.position as BufferAttribute).array);
  const water = new Mesh(waterGeo, waterMat);
  water.name = 'water';
  water.position.set(DOOR.cx, -DOOR.cy, WATER_Z);
  water.renderOrder = 2;
  const backWater = new Mesh(waterGeo, backWaterMat);
  backWater.position.set(DOOR.cx, -DOOR.cy, FRONT - DRUM_DEEP + 1);
  m.machine.add(water, backWater);
  const drumGlow = new PointLight(SOAP.clone(), 0, 70, 1.5);
  drumGlow.position.set(DOOR.cx, -DOOR.cy, FRONT - 6);
  m.machine.add(drumGlow);

  // Foam riding the surface.
  const foamMat = track(
    new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 1,
      flatShading: true,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const foamGeo = track(new SphereGeometry(1, 6, 4));
  const foam = Array.from({ length: FOAM }, (_, i) => {
    const f = new Mesh(foamGeo, foamMat);
    f.scale.setScalar(1.4 + hash(i + 3) * 1.4);
    m.machine.add(f);
    return f;
  });

  // The photo: the original print with its washed version over it, fading in.
  const url = ctx.thumbs[0];
  const printGeo = track(new PlaneGeometry(PHOTO.w, PHOTO.h));
  const before = new Mesh(
    printGeo,
    track(
      new MeshStandardMaterial({ map: photoTexture(url, track), roughness: 0.5, side: DoubleSide }),
    ),
  );
  const afterMat = track(
    new MeshStandardMaterial({
      map: photoTexture(url, track, ctx.accent),
      roughness: 0.5,
      side: DoubleSide,
      transparent: true,
      opacity: 0,
    }),
  );
  const after = new Mesh(printGeo, afterMat);
  after.position.z = 0.05;
  const photo = new Group();
  photo.name = 'photo';
  photo.add(before, after);
  ctx.scene.add(photo);

  // The clean photo on the line: hung from its top edge, a tag with the format, and two pegs.
  const hung = new Group();
  hung.name = 'hung';
  const hungPrint = new Mesh(
    printGeo,
    track(
      new MeshStandardMaterial({
        map: photoTexture(url, track, ctx.accent),
        roughness: 0.5,
        side: DoubleSide,
      }),
    ),
  );
  hungPrint.position.y = -PHOTO.h / 2;
  hung.add(hungPrint);
  const tag = new Group();
  const tagCard = new Mesh(
    track(new PlaneGeometry(17, 8)),
    track(
      new MeshBasicMaterial({
        map: labelTexture(label, '#1b1633', '#fbf9ff', track),
        side: DoubleSide,
      }),
    ),
  );
  tagCard.position.set(8.5, -3, 0);
  tag.add(tagCard);
  tag.position.set(PHOTO.w / 2 - 2, -PHOTO.h + 3, 0.4);
  hung.add(tag);
  const wood = track(
    new MeshStandardMaterial({ color: SUNSHINE, roughness: 0.7, flatShading: true }),
  );
  const steel = track(
    new MeshStandardMaterial({ color: '#d9d4ea', roughness: 0.3, metalness: 0.7 }),
  );
  const linePeg = buildPeg(track, wood, steel);
  linePeg.peg.name = 'line-peg';
  linePeg.peg.scale.setScalar(S);
  linePeg.peg.position.set(-7, 2.5, 0.8);
  hung.add(linePeg.peg);
  const clipSpot = new Object3D();
  clipSpot.position.set(7, 2.5, 0.8);
  hung.add(clipSpot);
  hung.visible = false;
  ctx.scene.add(hung);

  // Pip, with a clothes peg in its near paw.
  const fox: Fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripR.name = 'paw-r';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  const pawPeg = buildPeg(track, wood, steel);
  pawPeg.peg.position.y = 0.5;
  fox.gripL.add(pawPeg.peg);
  // The peg Pip throws, flying in the world once it leaves the paw.
  const flyPeg = buildPeg(track, wood, steel);
  flyPeg.peg.name = 'thrown-peg';
  flyPeg.peg.scale.setScalar(S);
  flyPeg.peg.visible = false;
  ctx.scene.add(flyPeg.peg);

  // Bubbles in the water, soap bubbles drifting up off the lid, suds, drips and sparkles.
  const bubbles = buildPoints(BUBBLES, 2.4, new Color('#ffffff'), track, true);
  bubbles.mat.blending = NormalBlending;
  m.machine.add(bubbles.points);
  const soapBubbles = buildPoints(SOAP_BUBBLES, 4, new Color('#e9f6ff'), track, true);
  soapBubbles.mat.blending = NormalBlending;
  ctx.scene.add(soapBubbles.points);
  const puff = buildPoints(PUFF, 4.2, new Color('#ffffff'), track, true);
  puff.mat.blending = NormalBlending;
  puff.points.visible = false;
  ctx.scene.add(puff.points);
  const drips = buildPoints(DRIPS, 2.6, SOAP.clone(), track, true);
  drips.mat.blending = NormalBlending;
  drips.points.visible = false;
  ctx.scene.add(drips.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const tint = new Color();
  const target = new Vector3();
  const tmp = new Vector3();
  const from = new Vector3();
  const release = new Vector3();
  const clip = new Vector3();
  const PEG_PAW = new Vector3(-5, 18, 8);
  const PEG_AIM = new Vector3(0.1, -1, 0.3);
  const REST_PAW = new Vector3(6, 20, 8);
  let finaleFor = -1;
  let walked = 0;
  let px = pipSpot(0).x;
  let pz = pipSpot(0).z;
  let released = false;
  let pose: ArmPose | null = null;
  let tossFrom: Vector3 | null = null;

  return {
    update(progress, t, dt) {
      const p = safe(progress);
      const { act, k } = washAct(p);
      const finale = act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const s = Math.max(0, finaleFor);
      const f = washFinale(s);
      const spinning = act === 'wash';
      if (!finale) {
        pose = null;
        released = false;
      }
      if (act !== 'toss') tossFrom = null;

      // The machine shimmies while it spins; the door, lights and dial follow the story.
      const shake = shakeAt(t, spinning);
      m.machine.position.x = shake;
      m.door.rotation.y = doorAngle(p, s);
      const lit = finale ? LIGHTS : litAt(p);
      const flash = finale && s < 0.6 && Math.floor(s * 8) % 2 === 1;
      m.lights.forEach((light, i) => {
        light.material = i < lit && !flash ? m.lightOn : m.lightOff;
      });
      m.dial.rotation.z = -MathUtils.degToRad(p * 270 - 135);
      m.doneLamp.material = finale ? m.mint : m.offLamp;
      m.busyLamp.material = finale ? m.offLamp : m.coral;
      if (spinning) m.spin.rotation.z = -drumAngle(t);

      // Water, coloured from soapy blue toward the tool colour, its surface sloshing with the spin.
      const level = waterAt(p, s);
      tint.copy(SOAP).lerp(ctx.accent, tintAt(p));
      waterMat.color.copy(tint);
      waterMat.emissive.copy(tint);
      backWaterMat.color.copy(tint).lerp(INK, 0.35);
      drumGlow.color.copy(tint);
      drumGlow.intensity = level * (1.4 + Math.sin(t * 5) * 0.2);
      water.visible = backWater.visible = level > 0.02;
      if (water.visible) {
        const pos = waterGeo.attributes.position as BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const bx = base[i * 3] ?? 0;
          const by = base[i * 3 + 1] ?? 0;
          pos.setY(i, Math.min(by, -surfaceAt(bx, level, t, spinning)));
        }
        pos.needsUpdate = true;
      }
      foam.forEach((bit, i) => {
        const x = (hash(i + 11) * 2 - 1) * 15 + Math.sin(t * 1.3 + i) * 2;
        const y = -surfaceAt(x, level, t, spinning);
        const half = Math.sqrt(Math.max(0, (DRUM_R - 1) ** 2 - y * y));
        bit.visible = level > 0.3 && Math.abs(x) < half - 2;
        bit.position.set(DOOR.cx + x, -DOOR.cy + y + 0.6, WATER_Z - 1 - hash(i + 5) * 16);
        bit.scale.setScalar((1.4 + hash(i + 3) * 1.4) * (0.85 + Math.sin(t * 6 + i * 2) * 0.15));
      });
      for (let i = 0; i < BUBBLES; i++) {
        const x = (hash(i + 21) * 2 - 1) * 14;
        const top = -surfaceAt(x, level, t, spinning);
        const floor = -DRUM_R + 3;
        const u = (t * (0.5 + hash(i + 31) * 0.5) + hash(i + 41)) % 1;
        if (level < 0.2 || top < floor + 2) bubbles.set(i, DOOR.cx, -DOOR.cy, -200);
        else
          bubbles.set(
            i,
            DOOR.cx + x + Math.sin(t * 5 + i) * 1.2,
            -DOOR.cy + floor + (top - floor) * u,
            WATER_Z - 0.5 - hash(i + 51) * 6,
          );
      }
      bubbles.done();
      // Soap bubbles escaping off the lid while it washes.
      soapBubbles.points.visible = spinning;
      if (spinning) {
        for (let i = 0; i < SOAP_BUBBLES; i++) {
          const u = (t * 0.35 + hash(i + 61)) % 1;
          soapBubbles.set(
            i,
            BOX.x + 14 + hash(i + 71) * (BOX.w - 28) + Math.sin(t * 2 + i * 3) * 3,
            -BOX.y + 2 + u * 34,
            -12 - hash(i + 81) * 30,
          );
        }
        soapBubbles.mat.opacity = 0.7;
        soapBubbles.done();
      }

      // Pip walks with the door, and jiggles with the machine while it holds on.
      const spot = pipSpot(p, s);
      const beforeX = px;
      const rate = finale && !f.holding ? 6 : 14;
      px = follow(px, spot.x, rate, dt);
      pz = follow(pz, spot.z, rate, dt);
      if (!finale) {
        px = Math.min(spot.x + 2, Math.max(spot.x - 2, px));
        pz = Math.min(spot.z + 2, Math.max(spot.z - 2, pz));
      }
      walked += Math.abs(px - beforeX);
      const speed = dt > 0 ? Math.abs(px - beforeX) / dt : 0;
      fox.root.position.copy(world(px + shake * 0.7, FLOOR_Y - (finale ? f.hop * 6 : 0), pz));
      fox.root.rotation.set(spinning ? 0.06 : 0.03, WASH_TURN - (WASH_TURN - 0.2) * f.cheer, 0);
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      m.machine.updateMatrixWorld(true);

      // Near paw: the peg, snapping open and shut now and then while Pip waits.
      holdAt(fox, 'L', PEG_PAW, PEG_AIM);
      pawPeg.open(t % 1.7 < 0.22 ? 0.4 : 0.05);

      // Far paw: holds the photo and throws it in, then the handle.
      let photoInPaw = false;
      if (act === 'toss') {
        if (k < 0.55) photoInPaw = true;
        throwArm(fox, 'R', k);
      } else if (act === 'shut' && k < REACHED) {
        // Stepping over, reaching out to catch the handle as the door swings back.
        m.grip.getWorldPosition(target);
        fox.body.worldToLocal(target);
        reach(fox, 'R', from.copy(REST_PAW).lerp(target, smooth(k / REACHED)));
      } else if (act !== 'finale' || f.holding) {
        m.grip.getWorldPosition(target);
        fox.body.worldToLocal(target);
        reach(fox, 'R', target);
      } else {
        fox.armR.rotation.set(-0.12, 0, 0.16);
        fox.elbowR.rotation.set(-0.3, 0, 0);
      }
      fox.root.updateMatrixWorld(true);

      // Finale: the peg throw from the near paw, then a cheer, eased in from wherever the arms were.
      if (finale) {
        if (!pose) pose = snapshot(fox);
        if (s < 0.25) mixPose(fox, pose, snapshot(fox), s / 0.25);
        if (f.throw > 0) throwArm(fox, 'L', f.throw);
        if (f.throw >= 0.55 && !released) {
          released = true;
          pawWorld(fox, 'L', release);
        }
        if (f.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), f.cheer);
        }
        fox.root.updateMatrixWorld(true);
      }
      pawPeg.peg.visible = !released;

      // The photo: in the paw, flying into the drum, tumbling in the water, then onto the line.
      afterMat.opacity = recolourAt(p);
      photo.visible = !(finale && f.fly > 0);
      if (photoInPaw) {
        pawWorld(fox, 'R', photo.position);
        photo.position.y += 4;
        photo.rotation.set(0, 0.3, Math.sin(t * 4) * 0.08);
        photo.scale.setScalar(1);
      } else if (act === 'toss') {
        if (!tossFrom) {
          tossFrom = new Vector3();
          pawWorld(fox, 'R', tossFrom);
        }
        const u = (k - 0.55) / 0.45;
        world(DOOR.cx - 3, DOOR.cy + 4, PHOTO_Z, target);
        photo.position.lerpVectors(tossFrom, target, u);
        photo.position.y += Math.sin(u * Math.PI) * 14;
        photo.rotation.set(u * 0.6, 0.3 * (1 - u), -u * Math.PI * 1.5);
        photo.scale.setScalar(1 - 0.25 * u);
      } else {
        // In the drum: tumbling while it spins, resting at the bottom before and after.
        const tum = spinning ? tumbleAt(t) : { x: -3, y: 6, turn: 0.3 };
        photo.position.set(DOOR.cx + tum.x + shake, -(DOOR.cy + tum.y), PHOTO_Z);
        photo.rotation.set(spinning ? Math.sin(t * 3) * 0.5 : 0, 0, -tum.turn);
        photo.scale.setScalar(0.75);
      }

      // The line and the clean photo flying onto it, then the thrown peg.
      const dip = lineDip(finale ? f.bounce : 0);
      line.set(dip, t);
      hung.visible = finale && f.fly > 0;
      if (hung.visible) {
        const fl = flightAt(f.fly);
        if (f.landed) {
          line.at(0.5, dip, hung.position);
          hung.position.y += 2;
          hung.position.z += 0.4;
          hung.rotation.set(0, 0, f.bounce * 0.12 + Math.sin(t * 1.6) * 0.03);
          hung.scale.setScalar(1);
        } else {
          hung.position.set(
            DOOR.cx + fl.x,
            -(DOOR.cy + fl.y),
            PHOTO_Z + (LINE_Z + 0.4 - PHOTO_Z) * f.fly,
          );
          hung.rotation.set(0, 0, -fl.turn);
          hung.scale.setScalar(fl.scale);
        }
        tag.rotation.z = -0.17 + Math.sin(t * 3) * 0.08;
        linePeg.peg.visible = f.landed;
        linePeg.open(0);
      }
      flyPeg.peg.visible = released;
      if (released) {
        hung.updateMatrixWorld(true);
        clipSpot.getWorldPosition(clip);
        if (f.clipped) {
          flyPeg.peg.position.copy(clip);
          flyPeg.peg.rotation.set(0, 0, hung.rotation.z);
          flyPeg.open(0);
        } else {
          const u = f.peg;
          flyPeg.peg.position.lerpVectors(release, clip, u);
          flyPeg.peg.position.y += Math.sin(u * Math.PI) * 22;
          flyPeg.peg.rotation.set(0, 0, -u * Math.PI * 4);
          flyPeg.open(0.35);
        }
      }

      // Pip watches the photo, the handle while it pulls, the line, then beams at the viewer.
      let look: { x: number; y: number } | null = null;
      if (act === 'toss' || act === 'wash') look = { x: photo.position.x, y: -photo.position.y };
      else if (act === 'shut' || f.holding) look = { x: HANDLE_X, y: DOOR.cy };
      else if (f.cheer < 0.3) look = { x: PEG_X, y: LINE.y + 12 };
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.3, -(look.y - 112) / 90)),
          Math.max(-0.5, Math.min(0.5, (look.x - px) / 140 - 0.3)),
          spinning ? Math.sin(t * 19) * 0.025 : 0,
        );
      } else fox.head.rotation.set(-0.06, -0.2, Math.sin(t * 6) * 0.08);
      const perk = finale ? 0.2 : spinning ? Math.sin(t * 19) * 0.04 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Suds spilling out of the door as it opens.
      const pa = s - 0.3;
      puff.points.visible = finale && pa >= 0 && pa < 0.9;
      if (puff.points.visible) {
        for (let i = 0; i < PUFF; i++) {
          const a = hash(i + 101) * Math.PI * 2;
          const r = pa * (14 + hash(i + 111) * 16);
          puff.set(
            i,
            DOOR.cx + Math.cos(a) * r * 0.9,
            -DOOR.cy + Math.sin(a) * r * 0.6 - pa * pa * 18,
            FRONT + 4 + r * 0.8,
          );
        }
        puff.mat.opacity = 0.85 * (1 - pa / 0.9);
        puff.done();
      }
      // Drips falling off the photo's bottom edge while it flies and hangs.
      drips.points.visible = hung.visible;
      if (drips.points.visible) {
        drips.mat.color.copy(tint);
        for (let i = 0; i < DRIPS; i++) {
          const u = (s * 1.6 + hash(i + 121)) % 1;
          tmp.set((hash(i + 131) * 2 - 1) * (PHOTO.w / 2 - 2), -PHOTO.h, 0.5);
          hungPrint.parent?.localToWorld(tmp);
          drips.set(i, tmp.x, tmp.y - u * u * 26, tmp.z);
        }
        drips.mat.opacity = 0.8;
        drips.done();
      }
      // Sparkles round the clean photo once both pegs are on.
      sparks.points.visible = finale && f.clipped;
      if (sparks.points.visible) {
        const age = s - 1.05;
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 141) * Math.PI * 2;
          const r = 8 + Math.min(1, age * 1.6) * (10 + hash(i + 151) * 16);
          const rise = ((age * 0.4 + hash(i + 161)) % 1) * 8;
          sparks.set(
            i,
            PEG_X + Math.cos(a) * r * 1.3,
            -(LINE.y + 14) + Math.sin(a) * r * 0.8 + rise,
            6,
          );
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
