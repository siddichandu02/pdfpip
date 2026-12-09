/*
 * PDF to images scene in 3D. Pip, in a little newsboy cap, stands behind an
 * instant camera on a tripod with a cable release bulb in its left paw. The
 * user's page stands on a copy stand across the floor and a clothesline runs
 * along the top. For each page the lens's focus ring turns while Pip lines
 * up the shot, then Pip squeezes the bulb: the camera kicks back, the flash
 * fires (a burst of light washes over the page, a flare and a few hot specks
 * fly off the flash window) and the ready light drops to red while it
 * recharges. The print slides up out of the slot on top; Pip's right paw
 * takes it, winds back and flicks it spinning up onto the line, where a
 * coloured peg catches it and it swings. Each print develops from dark to
 * the real page. Finale: the prints stop swinging and hang straight, the
 * line sparkles and Pip cheers with a hop. The numbers live in cameraPlan.ts.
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
  PlaneGeometry,
  PointLight,
  QuadraticBezierCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type CanvasTexture,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, pawWorld } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, dotTexture, hash } from './props3d';
import { aliveness, world, type Pilot, type PilotContext } from './pilot';
import {
  CAMERA_FLOOR,
  CAMERA_SCALE as S,
  CAM_3D,
  LINE_3D as LINE,
  LINE_Z,
  PIP_TURN,
  PIP_X,
  PIP_Z,
  PRINT_3D,
  SLOT,
  STAND_3D,
  cameraFinale,
  pegPoint,
  printCount,
  shotPlan,
} from './cameraPlan';

/** Canvas pixels per scene unit on a print or the stand page. */
const PX = 8;
/** Seconds a print takes to develop from dark to clear. */
const DEVELOP_S = 2.2;
const SPECKS = 12;
const SPARKS = 18;
const PAPER = new Color('#fbf9ff');
const INK = new Color('#2a2440');
const UP = new Vector3(0, 1, 0);
/** Where the left paw holds the bulb, in front of the chest (body space). */
const BULB_PAW = new Vector3(-4, 14, 9);
/** Where the cable plugs into the camera's back. */
const SOCKET = { x: CAM_3D.x - CAM_3D.w / 2 - 0.4, y: CAM_3D.y + 2, z: CAM_3D.z + 3 };
/** The flash window, top front of the camera. */
const FLASH = {
  x: CAM_3D.x + CAM_3D.w / 2 + 0.6,
  y: CAM_3D.y - CAM_3D.h / 2 + 3.5,
  z: CAM_3D.z - 3,
};
/** The lens's middle, on the camera's front. */
const LENS = { x: CAM_3D.x + CAM_3D.w / 2, y: CAM_3D.y + 1.5, z: CAM_3D.z + 1 };
const TRIPOD_HEAD = CAM_3D.y + CAM_3D.h / 2 + 1;

const hex = (c: Color) => `#${c.getHexString()}`;

/** A floor rug the whole scene stands on. */
function buildFloor(track: Track) {
  const rug = new Mesh(
    track(new BoxGeometry(210, 1.2, 50)),
    track(new MeshStandardMaterial({ color: '#3d3558', roughness: 0.95, flatShading: true })),
  );
  rug.position.copy(world(200, CAMERA_FLOOR + 0.6, 2));
  const stripe = new Mesh(
    track(new BoxGeometry(210, 1.3, 3)),
    track(new MeshStandardMaterial({ color: '#544a78', roughness: 0.95 })),
  );
  stripe.position.copy(world(200, CAMERA_FLOOR + 0.6, 20));
  const g = new Group();
  g.add(rug, stripe);
  return g;
}

/** Three splayed legs and a centre column under the camera. */
function buildTripod(track: Track) {
  const tripod = new Group();
  tripod.name = 'tripod';
  const metal = track(
    new MeshStandardMaterial({ color: '#6c6590', roughness: 0.4, metalness: 0.35 }),
  );
  const rubber = track(new MeshStandardMaterial({ color: '#2a2440', roughness: 0.9 }));
  const head = world(CAM_3D.x, TRIPOD_HEAD, CAM_3D.z);
  const feet = [
    world(CAM_3D.x - 17, CAMERA_FLOOR, CAM_3D.z + 9),
    world(CAM_3D.x + 17, CAMERA_FLOOR, CAM_3D.z + 9),
    world(CAM_3D.x + 2, CAMERA_FLOOR, CAM_3D.z - 16),
  ];
  feet.forEach((foot) => {
    const len = head.distanceTo(foot);
    const leg = new Mesh(track(new CylinderGeometry(0.7, 0.9, len, 6)), metal);
    leg.position.copy(head).add(foot).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(UP, foot.clone().sub(head).normalize().negate());
    const tip = new Mesh(track(new SphereGeometry(1.2, 6, 4)), rubber);
    tip.position.copy(foot);
    tripod.add(leg, tip);
  });
  const plate = new Mesh(track(new CylinderGeometry(4, 4.5, 2, 10)), metal);
  plate.position.copy(head);
  const column = new Mesh(track(new CylinderGeometry(0.8, 0.8, 14, 6)), metal);
  column.position.copy(head).add(new Vector3(0, -7, 0));
  const knob = new Mesh(track(new CylinderGeometry(1.3, 1.3, 2.4, 8)), rubber);
  knob.rotation.x = Math.PI / 2;
  knob.position.copy(head).add(new Vector3(0, -3, 4));
  tripod.add(plate, column, knob);
  return tripod;
}

/**
 * The instant camera: a cream body with an accent band, a hump for the
 * viewfinder, a lens with a ridged focus ring on the front, a flash window,
 * a ready light at the back and the print slot on top.
 */
function buildCamera(ctx: PilotContext) {
  const { track } = ctx;
  const cam = new Group();
  cam.name = 'instant-camera';
  const { w, h, d } = CAM_3D;
  const shell = track(
    new MeshStandardMaterial({ color: '#efeaff', roughness: 0.55, flatShading: true }),
  );
  const dark = track(new MeshStandardMaterial({ color: '#2a2440', roughness: 0.6 }));
  const body = new Mesh(track(new BoxGeometry(w, h, d)), shell);
  const band = new Mesh(
    track(new BoxGeometry(w + 0.2, 3, d + 0.2)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5 })),
  );
  band.position.y = -1;
  const hump = new Mesh(track(new BoxGeometry(13, 5, d - 4)), shell);
  hump.position.set(-5, h / 2 + 2.5, 0);
  const eyepiece = new Mesh(track(new BoxGeometry(1, 2.4, 3.6)), dark);
  eyepiece.position.set(-11.8, h / 2 + 2.6, 0);
  const slot = new Mesh(track(new BoxGeometry(PRINT_3D.w + 1.6, 0.6, 1.6)), dark);
  slot.position.set(SLOT.x - CAM_3D.x, h / 2 + 0.2, SLOT.z - CAM_3D.z);
  // Lens: a barrel, the focus ring that turns while Pip lines up, and the glass.
  const barrel = new Mesh(track(new CylinderGeometry(7, 7.5, 3.4, 18)), dark);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(w / 2 + 1.4, CAM_3D.y - LENS.y, LENS.z - CAM_3D.z);
  const ring = new Mesh(
    track(new CylinderGeometry(6.5, 6.5, 2.6, 12)),
    track(new MeshStandardMaterial({ color: '#4b4466', roughness: 0.5, flatShading: true })),
  );
  ring.rotation.z = -Math.PI / 2;
  ring.position.set(w / 2 + 4.2, CAM_3D.y - LENS.y, LENS.z - CAM_3D.z);
  ring.name = 'focus-ring';
  const glass = new Mesh(
    track(new CylinderGeometry(4.8, 4.8, 0.6, 18)),
    track(new MeshStandardMaterial({ color: '#1b1633', roughness: 0.1, metalness: 0.6 })),
  );
  glass.rotation.z = -Math.PI / 2;
  glass.position.set(w / 2 + 5.6, CAM_3D.y - LENS.y, LENS.z - CAM_3D.z);
  const glint = new Mesh(
    track(new SphereGeometry(0.9, 6, 4)),
    track(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 })),
  );
  glint.position.set(w / 2 + 6, CAM_3D.y - LENS.y + 1.8, LENS.z - CAM_3D.z + 1.2);
  // Flash window: glows when it fires.
  const flashMat = track(
    new MeshStandardMaterial({ color: '#fff6d6', emissive: '#fff6d6', emissiveIntensity: 0.1 }),
  );
  const flash = new Mesh(track(new BoxGeometry(0.6, 3.4, 6)), flashMat);
  flash.position.set(FLASH.x - CAM_3D.x, -(FLASH.y - CAM_3D.y), FLASH.z - CAM_3D.z);
  // Ready light at the back: green when charged, red while charging.
  const ledMat = track(new MeshBasicMaterial({ color: '#3ddc97' }));
  const led = new Mesh(track(new SphereGeometry(0.8, 6, 4)), ledMat);
  led.position.set(-w / 2 - 0.3, h / 2 - 3, -3);
  const socket = new Mesh(track(new CylinderGeometry(0.8, 0.8, 1.2, 6)), dark);
  socket.rotation.z = Math.PI / 2;
  socket.position.set(SOCKET.x - CAM_3D.x, -(SOCKET.y - CAM_3D.y), SOCKET.z - CAM_3D.z);
  cam.add(body, band, hump, eyepiece, slot, barrel, ring, glass, glint, flash, led, socket);
  return { cam, ring, flashMat, ledMat, glint };
}

/** The cable release bulb for the left paw: a rubber bulb with a short metal nozzle. */
function buildBulb(track: Track) {
  const group = new Group();
  group.name = 'release-bulb';
  const bulb = new Mesh(
    track(new SphereGeometry(2.4, 10, 8)),
    track(new MeshStandardMaterial({ color: '#2a2440', roughness: 0.7 })),
  );
  bulb.scale.set(1, 1.25, 1);
  const nozzle = new Mesh(
    track(new CylinderGeometry(0.5, 0.7, 2.4, 6)),
    track(new MeshStandardMaterial({ color: '#c9c4de', roughness: 0.3, metalness: 0.5 })),
  );
  nozzle.position.y = 3.6;
  const end = new Group();
  end.position.y = 4.8;
  group.add(bulb, nozzle, end);
  return { group, bulb, end };
}

/** A newsboy cap for Pip: a soft crown and a short brim, in the accent. */
function buildCap(ctx: PilotContext) {
  const { track } = ctx;
  const cap = new Group();
  cap.name = 'newsboy-cap';
  const cloth = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(INK, 0.35),
      roughness: 0.9,
      flatShading: true,
    }),
  );
  const crown = new Mesh(
    track(new SphereGeometry(11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)),
    cloth,
  );
  crown.scale.set(1.15, 0.75, 1.05);
  const button = new Mesh(track(new SphereGeometry(1.4, 6, 4)), cloth);
  button.position.y = 5.4;
  const brim = new Mesh(
    track(new CylinderGeometry(7, 7, 0.8, 12, 1, false, -Math.PI / 2, Math.PI)),
    cloth,
  );
  brim.position.set(0, 0.2, 8.4);
  brim.scale.set(1, 1, 0.55);
  cap.add(crown, button, brim);
  cap.position.set(0, 25.5, -0.5);
  cap.rotation.x = -0.12;
  return cap;
}

/**
 * Draws a picture of the user's page (or a few ruled lines) into a box of
 * the canvas, cropped to fill it.
 */
function drawPage(
  g: CanvasRenderingContext2D,
  pic: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  tint: string,
) {
  if (pic && pic.naturalWidth) {
    const k = Math.max(w / pic.naturalWidth, h / pic.naturalHeight);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(pic, x, y, pic.naturalWidth * k, pic.naturalHeight * k);
    g.restore();
    return;
  }
  g.fillStyle = '#ffffff';
  g.fillRect(x, y, w, h);
  g.fillStyle = tint;
  g.fillRect(x + w * 0.1, y + h * 0.1, w * 0.55, h * 0.09);
  for (let l = 0; l < 5; l++) {
    g.fillRect(x + w * 0.1, y + h * (0.3 + l * 0.12), l === 4 ? w * 0.4 : w * 0.8, h * 0.05);
  }
}

/** A thin box with a canvas on its front face. */
function faceBox(track: Track, w: number, h: number, t: number, tex: CanvasTexture) {
  const edge = track(new MeshStandardMaterial({ color: '#e9e4f6', roughness: 0.9 }));
  const face = track(new MeshStandardMaterial({ map: tex, roughness: 0.75 }));
  return new Mesh(track(new BoxGeometry(w, h, t)), [edge, edge, edge, edge, face, edge]);
}

/** The copy stand: a base, a post and a sloped board holding the page being photographed. */
function buildStand(ctx: PilotContext, img: { current: HTMLImageElement | null }) {
  const { track } = ctx;
  const stand = new Group();
  stand.name = 'copy-stand';
  stand.position.copy(world(STAND_3D.x, STAND_3D.bottom, STAND_3D.z));
  stand.rotation.y = STAND_3D.turn;
  const wood = track(
    new MeshStandardMaterial({ color: '#b0774c', roughness: 0.8, flatShading: true }),
  );
  const base = new Mesh(track(new BoxGeometry(26, 2.4, 14)), wood);
  base.position.y = 1.2;
  const post = new Mesh(track(new BoxGeometry(2.6, STAND_3D.up, 2.6)), wood);
  post.position.set(0, STAND_3D.up / 2, -3);
  const board = new Group();
  board.position.set(0, STAND_3D.up, 0);
  board.rotation.x = -STAND_3D.lean;
  const back = new Mesh(track(new BoxGeometry(STAND_3D.w + 4, STAND_3D.h + 4, 1.6)), wood);
  back.position.set(0, STAND_3D.h / 2 - 6, -1);
  const ledge = new Mesh(track(new BoxGeometry(STAND_3D.w + 6, 1.6, 3.4)), wood);
  ledge.position.set(0, -7.6, 0.8);

  const W = STAND_3D.w * PX;
  const H = STAND_3D.h * PX;
  const { tex, g } = canvasTexture(track, W, H, () => {});
  const tint = hex(ctx.accent.clone().lerp(PAPER, 0.55));
  const label = hex(ctx.accent.clone().lerp(INK, 0.25));
  let drawn = '';
  const paint = (page: number) => {
    const key = `${page}:${img.current ? 1 : 0}`;
    if (!g || key === drawn) return;
    drawn = key;
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, W, H);
    drawPage(g, img.current, 3 * PX, 4 * PX, W - 6 * PX, H - 11 * PX, tint);
    g.strokeStyle = 'rgba(42,36,64,0.25)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, W - 4, H - 4);
    g.fillStyle = label;
    g.font = `800 ${4.4 * PX}px "Bricolage Grotesque", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`p. ${page}`, W / 2, H - 3.6 * PX);
    tex.needsUpdate = true;
  };
  const page = faceBox(track, STAND_3D.w, STAND_3D.h, 0.5, tex);
  page.name = 'stand-page';
  const holder = new Group();
  holder.add(page);
  page.position.set(0, STAND_3D.h / 2 - 6, 0.2);
  const pageMat = (page.material as MeshStandardMaterial[])[4] as MeshStandardMaterial;
  // Two clips at the top.
  const clipMat = track(
    new MeshStandardMaterial({ color: '#c9c4de', metalness: 0.5, roughness: 0.3 }),
  );
  [-8, 8].forEach((x) => {
    const clip = new Mesh(track(new BoxGeometry(4, 3, 1.4)), clipMat);
    clip.position.set(x, STAND_3D.h - 6.5, 0.9);
    board.add(clip);
  });
  board.add(back, ledge, holder);
  stand.add(base, post, board);
  return { stand, holder, paint, pageMat };
}

/**
 * One print: a white instant-film frame with the user's page in the picture
 * area and its page number in the wide bottom strip. Hangs from its top
 * middle (the peg), and develops from dark as `dev` goes from 0 to 1.
 */
function buildPrint(
  ctx: PilotContext,
  img: { current: HTMLImageElement | null },
  number: number,
  pegColor: Color,
) {
  const { track } = ctx;
  const { w, h, t } = PRINT_3D;
  const W = w * PX;
  const H = h * PX;
  const { tex, g } = canvasTexture(track, W, H, () => {});
  const tint = hex(ctx.accent.clone().lerp(PAPER, 0.55));
  const dark = hex(INK);
  let drawn = '';
  const paint = (dev: number) => {
    const key = `${Math.round(dev * 12)}:${img.current ? 1 : 0}`;
    if (!g || key === drawn) return;
    drawn = key;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    const px = 1.2 * PX;
    const pw = W - 2 * px;
    const ph = H - px - 3.6 * PX;
    drawPage(g, img.current, px, px, pw, ph, tint);
    // The developer: a dark, slightly coloured film that clears as it develops.
    const d = Math.round(dev * 12) / 12;
    if (d < 1) {
      g.globalAlpha = 0.95 * (1 - d);
      g.fillStyle = dark;
      g.fillRect(px, px, pw, ph);
      g.globalAlpha = 0.3 * Math.sin(d * Math.PI);
      g.fillStyle = hex(ctx.accent);
      g.fillRect(px, px, pw, ph);
      g.globalAlpha = 1;
    }
    g.fillStyle = dark;
    g.font = `800 ${2.4 * PX}px "Bricolage Grotesque", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), W / 2, H - 1.8 * PX);
    g.strokeStyle = 'rgba(42,36,64,0.2)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, W - 3, H - 3);
    tex.needsUpdate = true;
  };
  paint(0);
  const pivot = new Group();
  const mesh = faceBox(track, w, h, t, tex);
  mesh.position.y = -h / 2;
  const peg = new Mesh(
    track(new BoxGeometry(2.2, 4.4, 1.6)),
    track(new MeshStandardMaterial({ color: pegColor, roughness: 0.6, flatShading: true })),
  );
  peg.position.set(0, -0.6, 0.6);
  peg.name = 'peg';
  pivot.add(mesh, peg);
  return { pivot, peg, paint };
}

/** The clothesline: two posts and a sagging cord between them, the same curve as the flat line. */
function buildLine(track: Track) {
  const line = new Group();
  line.name = 'clothesline';
  const wood = track(
    new MeshStandardMaterial({ color: '#6c6590', roughness: 0.8, flatShading: true }),
  );
  const a = world(LINE.x1, LINE.y1, LINE_Z);
  const b = world(LINE.x2, LINE.y2, LINE_Z);
  const mid = world((LINE.x1 + LINE.x2) / 2, (LINE.y1 + LINE.y2) / 2 + LINE.sag * 2, LINE_Z);
  const cord = new Mesh(
    track(new TubeGeometry(new QuadraticBezierCurve3(a, mid, b), 30, 0.45, 5)),
    track(new MeshStandardMaterial({ color: '#e9e4f6', roughness: 0.7 })),
  );
  [
    { x: LINE.x1, y: LINE.y1 },
    { x: LINE.x2, y: LINE.y2 },
  ].forEach((end) => {
    const len = CAMERA_FLOOR - end.y + 4;
    const post = new Mesh(track(new BoxGeometry(2.4, len, 2.4)), wood);
    post.position.copy(world(end.x, end.y - 4 + len / 2, LINE_Z - 1));
    const cap = new Mesh(track(new SphereGeometry(1.8, 6, 4)), wood);
    cap.position.copy(world(end.x, end.y - 4, LINE_Z - 1));
    line.add(post, cap);
  });
  line.add(cord);
  return line;
}

/** Builds the PDF to images scene's 3D cast and returns its per-frame update. */
export function cameraPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const n = printCount(ctx.slices);
  const numbers = Array.from({ length: n }, (_, i) => i + 1);

  ctx.scene.add(buildFloor(track));
  ctx.scene.add(buildTripod(track));
  const camera = buildCamera(ctx);
  ctx.scene.add(camera.cam);
  ctx.scene.add(buildLine(track));
  const img: { current: HTMLImageElement | null } = { current: null };
  const stand = buildStand(ctx, img);
  ctx.scene.add(stand.stand);
  const pegColors = [ctx.accent, new Color('#ffc857'), new Color('#3ddc97'), new Color('#ff6b8b')];
  const prints = numbers.map((num, i) => {
    const print = buildPrint(ctx, img, num, pegColors[i % pegColors.length] ?? ctx.accent);
    print.pivot.name = `print-${i}`;
    print.pivot.visible = false;
    ctx.scene.add(print.pivot);
    return print;
  });
  const url = ctx.thumbs[0];
  if (url) {
    const im = new Image();
    im.onload = () => {
      img.current = im;
    };
    im.src = url;
  }

  // The flash: a light that bursts, a flare over the window and a soft cone toward the stand.
  const flashLight = new PointLight(new Color('#fff6d6'), 0, 180, 1.4);
  flashLight.position.copy(world(FLASH.x + 4, FLASH.y, FLASH.z + 6));
  ctx.scene.add(flashLight);
  const flare = new Mesh(
    track(new PlaneGeometry(26, 26)),
    track(
      new MeshBasicMaterial({
        map: dotTexture(track),
        color: '#fff6d6',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    ),
  );
  flare.position.copy(world(FLASH.x + 1, FLASH.y, FLASH.z + 4));
  flare.renderOrder = 5;
  ctx.scene.add(flare);
  const coneLen = Math.hypot(STAND_3D.x - LENS.x, CAM_3D.z - STAND_3D.z);
  const cone = new Mesh(
    track(new ConeGeometry(16, coneLen, 16, 1, true)),
    track(
      new MeshBasicMaterial({
        color: '#fff6d6',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    ),
  );
  // Tip at the flash window, opening toward the page on the stand.
  const standMid = world(
    STAND_3D.x,
    STAND_3D.bottom - STAND_3D.up - STAND_3D.h / 2 + 6,
    STAND_3D.z,
  );
  const flashAt = world(FLASH.x, FLASH.y, FLASH.z);
  cone.position.copy(flashAt).add(standMid).multiplyScalar(0.5);
  cone.quaternion.setFromUnitVectors(UP, flashAt.clone().sub(standMid).normalize());
  ctx.scene.add(cone);
  const specks = buildPoints(SPECKS, 3, new Color('#fff1b8'), track, true);
  specks.points.visible = false;
  ctx.scene.add(specks.points);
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
  fox.head.add(buildCap(ctx));
  const bulb = buildBulb(track);
  fox.gripL.add(bulb.group);

  // The cable from the bulb to the camera: a tube rebuilt each frame as the paw moves.
  const cableMat = track(new MeshStandardMaterial({ color: '#2a2440', roughness: 0.6 }));
  const cable = new Mesh(new TubeGeometry(), cableMat);
  cable.name = 'release-cable';
  ctx.scene.add(cable);
  const socket = world(SOCKET.x, SOCKET.y, SOCKET.z);
  const camHome = world(CAM_3D.x, CAM_3D.y, CAM_3D.z);
  camera.cam.position.copy(camHome);

  const target = new Vector3();
  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const curveMid = new Vector3();
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let lastShots = 0;
  let lastPage = -1;
  let pageAt = -10;
  let flashT = -10;
  let flashed = -1;
  const devFrom = new Array<number>(n).fill(-1);
  const landedAt = new Array<number>(n).fill(-1);

  return {
    update(progress, t, dt) {
      const plan = shotPlan(progress, n);
      const finale = plan.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = cameraFinale(Math.max(0, finaleFor));
      if (!finale) from = null;

      // A replay or a jump back clears the line.
      if (plan.shots < lastShots) {
        devFrom.fill(-1);
        landedAt.fill(-1);
        flashed = -1;
      }
      for (let i = lastShots; i < plan.shots; i++) landedAt[i] = t;
      lastShots = plan.shots;
      if (plan.flash > 0 && flashed !== plan.page) {
        flashed = plan.page;
        flashT = t;
      }
      // The print starts developing as soon as it comes out of the slot.
      if (plan.print.where !== 'none' && devFrom[plan.page] === -1) devFrom[plan.page] = t;
      for (let i = 0; i < plan.shots; i++) if (devFrom[i] === -1) devFrom[i] = t;

      // Pip stands behind the camera; a little hop in the cheer.
      fox.root.position.copy(world(PIP_X, CAMERA_FLOOR - beats.hop * 6 * beats.cheer, PIP_Z));
      aliveness(fox, t, 0, 0);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Right paw: on the camera, then taking the print and flicking it up to the line.
      target.set(plan.paw.x, plan.paw.y, plan.paw.z);
      fox.body.worldToLocal(target);
      holdAt(fox, 'R', target, UP);
      // Left paw: the bulb by the chest, pulled in a touch as it is squeezed.
      holdAt(
        fox,
        'L',
        tmp.set(BULB_PAW.x + plan.squeeze * 0.6, BULB_PAW.y - plan.squeeze * 0.4, BULB_PAW.z),
        tmp2.set(0.6, 1, 0.2).normalize(),
      );

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);

      // The bulb squashes when squeezed.
      bulb.bulb.scale.set(
        1 + plan.squeeze * 0.25,
        1.25 - plan.squeeze * 0.45,
        1 + plan.squeeze * 0.25,
      );

      // Pip looks at the page while lining up, then follows the print.
      const look =
        finale && beats.cheer > 0
          ? null
          : plan.step === 'aim' || plan.step === 'click'
            ? { x: STAND_3D.x, y: STAND_3D.bottom - STAND_3D.up - 10 }
            : { x: plan.print.at.x, y: -plan.print.at.y };
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.35, -(look.y - 95) / 110)),
          Math.max(-0.4, Math.min(0.6, (look.x - PIP_X) / 120 - 0.2)),
          0,
        );
      } else {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      }
      // Squint (eyes narrow) at the moment of the flash.
      const age = t - flashT;
      if (age >= 0 && age < 0.25) fox.eyes.scale.y = 0.3;
      const perk = finale ? 0.18 : plan.step === 'click' ? 0.12 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The cable sags from the bulb's nozzle to the camera's socket.
      const nozzle = bulb.end.getWorldPosition(tmp);
      curveMid.copy(nozzle).add(socket).multiplyScalar(0.5);
      curveMid.y -= 12;
      curveMid.z += 4;
      cable.geometry.dispose();
      cable.geometry = new TubeGeometry(
        new QuadraticBezierCurve3(nozzle.clone(), curveMid, socket),
        14,
        0.4,
        4,
      );

      // Camera: the focus ring turns while aiming, a kick back on the flash.
      camera.ring.rotation.x = plan.focus * 1.6 + (finale ? 0 : Math.sin(t * 0.7) * 0.03);
      const kick = age >= 0 && age < 0.4 ? Math.sin((age / 0.4) * Math.PI) * Math.exp(-age * 4) : 0;
      camera.cam.position.set(camHome.x - kick * 1.6, camHome.y + kick * 0.4, camHome.z);
      camera.cam.rotation.z = kick * 0.05;
      const burst = age >= 0 ? Math.exp(-age * 9) : 0;
      camera.flashMat.emissiveIntensity = 0.1 + burst * 4;
      flashLight.intensity = burst * 9000;
      (flare.material as MeshBasicMaterial).opacity = burst;
      flare.scale.setScalar(0.6 + (1 - burst) * 0.8);
      (cone.material as MeshBasicMaterial).opacity = burst * 0.22;
      // The ready light goes red after a flash and back to green once recharged.
      camera.ledMat.color.set(age >= 0 && age < 0.9 && !finale ? '#ff6b8b' : '#3ddc97');
      (camera.glint.material as MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 2.2) * 0.25;
      // The page on the stand lights up in the flash.
      stand.pageMat.emissive.set('#fff6d6');
      stand.pageMat.emissiveIntensity = burst * 0.8;

      // Hot specks off the flash window.
      specks.points.visible = age >= 0 && age < 0.6;
      if (specks.points.visible) {
        for (let i = 0; i < SPECKS; i++) {
          const a = (hash(i + 5) - 0.5) * 1.6;
          const r = 2 + age * (30 + hash(i + 17) * 30);
          specks.set(
            i,
            FLASH.x + Math.cos(a) * r,
            -FLASH.y + Math.sin(a) * r * 0.8 - age * age * 20,
            FLASH.z + (hash(i + 29) - 0.5) * 10,
          );
        }
        specks.mat.opacity = 1 - age / 0.6;
        specks.done();
      }

      // The page on the stand: the one being shot, a fresh one bobs in when it changes.
      const onStand = numbers[Math.min(plan.shots, n - 1)] ?? 1;
      if (onStand !== lastPage) {
        lastPage = onStand;
        pageAt = t;
      }
      stand.paint(onStand);
      const since = t - pageAt;
      stand.holder.position.y = since < 0.4 ? -8 * (1 - Math.min(1, since / 0.4)) ** 2 : 0;

      // Prints: on the line, in the slot, in the paw or in the air.
      prints.forEach((print, i) => {
        const pivot = print.pivot;
        const onLine = i < plan.shots;
        const current = !onLine && i === plan.page && plan.print.where !== 'none';
        pivot.visible = onLine || current;
        if (!pivot.visible) return;
        if (onLine) {
          const p = pegPoint(i, n);
          pivot.position.set(p.x, p.y, p.z);
          const landed = t - (landedAt[i] ?? t);
          const swing = 0.35 * Math.exp(-landed * 2.5) * Math.sin(landed * 9);
          const breeze = Math.sin(t * 1.3 + i * 0.9) * 0.05 * (1 - beats.straighten);
          pivot.rotation.set(
            0,
            0,
            (swing + breeze + (i % 2 ? 0.04 : -0.04)) * (1 - beats.straighten),
          );
          print.peg.scale.y = 1 + 0.25 * Math.exp(-landed * 8);
        } else {
          const at =
            plan.print.where === 'paw' ? pawWorld(fox, 'R', tmp2) : tmp2.copy(plan.print.at);
          if (plan.print.where === 'paw') at.y -= 1;
          pivot.position.copy(at);
          pivot.rotation.set(0, 0, plan.print.spin);
        }
        print.peg.visible = onLine;
        const from0 = devFrom[i] ?? -1;
        const dev = from0 < 0 ? 0 : Math.min(1, (t - from0) / DEVELOP_S);
        print.paint(Math.max(dev, finale ? Math.min(1, finaleFor / 1.2) : 0));
      });

      // Finale sparkles along the line.
      sparks.points.visible = finale && finaleFor > 0.2;
      if (sparks.points.visible) {
        const s = finaleFor - 0.2;
        for (let i = 0; i < SPARKS; i++) {
          const h = pegPoint(Math.floor(hash(i + 40) * n), n);
          const rise = ((s * 0.4 + hash(i + 60)) % 1) * 14;
          sparks.set(
            i,
            h.x + (hash(i + 80) - 0.5) * 18,
            h.y - 6 - PRINT_3D.h * hash(i + 90) + rise,
            LINE_Z + 6,
          );
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.4);
        sparks.done();
      }
    },
  };
}
