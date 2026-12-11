/*
 * Color palette scene in 3D. The user's photo stands on an easel at the left
 * and a row of open paint cans waits on a drop cloth at the right. Pip, in a
 * folded paper painter's hat, holds a giant eyedropper in one paw and a
 * closed deck of paint chips in the other. For each colour it dips the glass
 * tip to a spot on the photo (a ring glows there and specks of colour are
 * drawn up), lets the rubber bulb go so the colour climbs the glass, swings
 * round to the cans and squeezes: the paint arcs over and splashes into its
 * can, which fills, splats the cloth and gets its lid, and that colour's chip
 * in the deck takes it on. Finale: the deck fans open in the palette's real
 * colours, Pip holds it up with the dropper and hops, sparkles over the cans.
 * The numbers live in paintPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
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
  PointLight,
  RingGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, hash, photoTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  CAN_3D,
  FLOOR_Y,
  PAINT_PIP,
  PAINT_SCALE as S,
  PHOTO_3D,
  STOOL_H,
  can3dX,
  dropperTrip,
  levelOf,
  mouthOf,
  paintFinale,
  paletteOf,
  spotOf,
  squirtArc,
  tubeAt,
  turnAt,
  type DropperStep,
} from './paintPlan';
import { crisp } from '../../../pip3d/look';

/** The dropper's glass, from the collar to where the tip cone starts, in model units. */
const TUBE = 18;
const STREAM = 40;
const SPLASH = 12;
const MOTES = 10;
const SPARKLES = 14;
/** Seconds per step of the lids' drop spring. */
const SPRING_STEP = 1 / 120;
/** Where the tip waits while Pip is not working (world, y up). */
const READY_TIP = new Vector3(126, -126, 30);
const READY_AIM = new Vector3(-0.15, -1, 0.45).normalize();
/** Where the deck of chips sits in Pip's other paw (body space). */
const DECK_PAW = new Vector3(9, 17, 9);
const DOWN = new Vector3(0, -1, 0);

/** The giant eyedropper: rubber bulb above the paw, glass tube and tip below, paint inside. */
function buildDropper(track: Track, accent: Color) {
  const group = new Group();
  group.name = 'eyedropper';
  const rubber = track(
    new MeshStandardMaterial({
      color: accent.clone().lerp(new Color('#1b1033'), 0.25),
      roughness: 0.55,
      flatShading: true,
    }),
  );
  const brass = track(
    new MeshStandardMaterial({ color: '#d6a74a', roughness: 0.35, metalness: 0.6 }),
  );
  const glass = track(
    new MeshStandardMaterial({
      color: '#eef6ff',
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const paint = track(new MeshStandardMaterial({ color: accent, roughness: 0.3 }));

  const bulb = new Mesh(track(new IcosahedronGeometry(3.2, 1)), rubber);
  bulb.position.y = 4.4;
  bulb.scale.set(1, 1.3, 1);
  const collar = new Mesh(track(new CylinderGeometry(2.2, 2.2, 2, 10)), brass);
  collar.position.y = 0.4;
  const tube = new Mesh(track(new CylinderGeometry(1.75, 1.75, TUBE, 12, 1, true)), glass);
  tube.position.y = -0.5 - TUBE / 2;
  const cone = new Mesh(track(new ConeGeometry(1.75, 4, 12, 1, true)), glass);
  cone.rotation.x = Math.PI;
  cone.position.y = -0.5 - TUBE - 2;
  // Paint stands in the glass from the bottom up; the tip cone fills first.
  const fillGeo = track(new CylinderGeometry(1.45, 1.45, 1, 12));
  fillGeo.translate(0, 0.5, 0);
  const fill = new Mesh(fillGeo, paint);
  fill.position.y = -0.5 - TUBE;
  const tipFill = new Mesh(track(new ConeGeometry(1.45, 3.4, 12)), paint);
  tipFill.rotation.x = Math.PI;
  tipFill.position.y = -0.5 - TUBE - 1.7;
  const shine = new Mesh(
    track(new BoxGeometry(0.25, TUBE * 0.8, 0.25)),
    track(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })),
  );
  shine.position.set(1.05, -0.5 - TUBE / 2, 1.2);
  const tip = new Object3D();
  tip.name = 'dropper-tip';
  tip.position.y = -0.5 - TUBE - 4.2;
  group.add(bulb, collar, tube, cone, fill, tipFill, shine, tip);
  const tool: Tool = { group, tip };
  return {
    tool,
    paint,
    /** Sets how much paint is in the glass (0 to 1) and how hard the bulb is squeezed (0 to 1). */
    set(amount: number, squeeze: number) {
      const a = Math.min(1, Math.max(0, amount));
      fill.visible = a > 0.02;
      fill.scale.y = Math.max(0.01, a * (TUBE - 0.6));
      tipFill.visible = a > 0.005;
      bulb.scale.set(1 + squeeze * 0.18, 1.3 * (1 - squeeze * 0.32), 1 + squeeze * 0.18);
    },
  };
}

/** A folded paper painter's hat (the newspaper kind), with a couple of paint dabs on the front. */
function buildHat(fox: Fox, track: Track, dabs: readonly string[]) {
  const paper = track(
    new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.8, flatShading: true }),
  );
  const hat = new Group();
  hat.name = 'painter-hat';
  const tent = new Mesh(track(new ConeGeometry(8, 9, 4, 1)), paper);
  tent.rotation.y = Math.PI / 4;
  tent.scale.set(1, 1, 0.42);
  tent.position.y = 5.6;
  const brim = new Mesh(track(new BoxGeometry(12.6, 2.4, 5.6)), paper);
  brim.position.y = 1.2;
  hat.add(tent, brim);
  dabs.slice(0, 3).forEach((c, i) => {
    const dab = new Mesh(
      track(new CircleGeometry(0.8 + hash(i + 4) * 0.5, 7)),
      track(new MeshBasicMaterial({ color: c })),
    );
    dab.position.set(-3 + i * 2.8, 3.2 + hash(i) * 3, 2.85 - i * 0.05);
    dab.rotation.x = -0.12;
    hat.add(dab);
  });
  hat.position.set(0, 23, -0.6);
  hat.rotation.z = 0.1;
  fox.head.add(hat);
  return hat;
}

/** A box stretched between two world points, for easel legs. */
function beam(from: Vector3, to: Vector3, thick: number, mat: Material, track: Track) {
  const len = from.distanceTo(to);
  const mesh = new Mesh(track(new BoxGeometry(thick, len, thick)), mat);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    new Vector3().subVectors(to, from).normalize(),
  );
  return mesh;
}

/** Soft creased canvas for the drop cloth. */
function clothTexture(track: Track) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, 128, 48);
    g.strokeStyle = 'rgba(120,100,80,0.18)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(hash(i) * 128, 0);
      g.quadraticCurveTo(hash(i + 9) * 128, 24, hash(i + 3) * 128, 48);
      g.stroke();
    }
  }
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  return tex;
}

/** One paint can: open tin with a rim, a wire handle, paint that rises, a lid and a drip down the side. */
function buildCan(track: Track, tin: Material, rimMat: Material, color: Color) {
  const can = new Group();
  const body = new Mesh(
    track(new CylinderGeometry(CAN_3D.r, CAN_3D.r, CAN_3D.h, 16, 1, true)),
    tin,
  );
  body.position.y = CAN_3D.h / 2;
  const bottom = new Mesh(track(new CircleGeometry(CAN_3D.r, 16)), tin);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.3;
  const rim = new Mesh(track(new TorusGeometry(CAN_3D.r, 0.6, 6, 18)), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = CAN_3D.h;
  const handle = new Mesh(track(new TorusGeometry(CAN_3D.r - 0.4, 0.3, 4, 16, Math.PI)), rimMat);
  handle.position.y = CAN_3D.h - 3;
  handle.rotation.set(-0.5, 0, 0);
  const label = new Mesh(
    track(new CylinderGeometry(CAN_3D.r + 0.05, CAN_3D.r + 0.05, 6, 16, 1, true, -0.9, 1.8)),
    track(new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.8 })),
  );
  label.position.y = CAN_3D.h * 0.42;
  const paintMat = track(new MeshStandardMaterial({ color, roughness: 0.35 }));
  const stripe = new Mesh(
    track(new CylinderGeometry(CAN_3D.r + 0.1, CAN_3D.r + 0.1, 2, 16, 1, true, -0.9, 1.8)),
    paintMat,
  );
  stripe.position.y = CAN_3D.h * 0.42;
  const paintGeo = track(new CylinderGeometry(CAN_3D.r - 0.4, CAN_3D.r - 0.4, 1, 16));
  paintGeo.translate(0, 0.5, 0);
  const paint = new Mesh(paintGeo, paintMat);
  paint.position.y = 0.5;
  const lid = new Mesh(
    track(new CylinderGeometry(CAN_3D.r + 0.8, CAN_3D.r + 0.8, 1.6, 16)),
    paintMat,
  );
  lid.name = 'lid';
  const dripGeo = track(new BoxGeometry(1.4, 1, 0.5));
  dripGeo.translate(0, -0.5, 0);
  const drip = new Mesh(dripGeo, paintMat);
  drip.position.set(2.2, CAN_3D.h, CAN_3D.r + 0.15);
  can.add(body, bottom, rim, handle, label, stripe, paint, lid, drip);
  return { can, paint, lid, drip };
}

/** Builds the palette scene's 3D cast (one can per colour) and returns its per-frame update. */
export function paintPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const palette = paletteOf(ctx.colors).map((c) => new Color(c));
  const hexes = palette.map((c) => `#${c.getHexString()}`);
  const n = palette.length;
  const mat = (color: string | Color, extra: Record<string, unknown> = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra }));
  const wood = mat('#9a7356');

  // Drop cloth under the cans, with a splat by each can once its paint lands.
  const cloth = new Mesh(
    track(new PlaneGeometry(156, 44)),
    track(new MeshStandardMaterial({ map: clothTexture(track), roughness: 0.95 })),
  );
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.copy(world(230, FLOOR_Y - 0.1, 4));
  ctx.scene.add(cloth);
  const splats = palette.map((c, i) => {
    const s = new Mesh(
      track(new CircleGeometry(2.6 + hash(i + 2) * 1.6, 9)),
      track(new MeshBasicMaterial({ color: c })),
    );
    s.rotation.x = -Math.PI / 2;
    s.position.copy(
      world(can3dX(i, n) + (hash(i) - 0.5) * 12, FLOOR_Y - 0.3, 10 + hash(i + 5) * 6),
    );
    s.scale.setScalar(0.001);
    ctx.scene.add(s);
    return s;
  });

  // The easel and the photo.
  const leg = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) =>
    ctx.scene.add(beam(world(x1, y1, z1), world(x2, y2, z2), 2.6, wood, track));
  const bottomY = PHOTO_3D.y + PHOTO_3D.h / 2;
  leg(
    PHOTO_3D.x - 18,
    PHOTO_3D.y - PHOTO_3D.h / 2 - 8,
    PHOTO_3D.z - 2,
    PHOTO_3D.x - 34,
    FLOOR_Y,
    PHOTO_3D.z + 8,
  );
  leg(
    PHOTO_3D.x + 18,
    PHOTO_3D.y - PHOTO_3D.h / 2 - 8,
    PHOTO_3D.z - 2,
    PHOTO_3D.x + 34,
    FLOOR_Y,
    PHOTO_3D.z + 8,
  );
  leg(
    PHOTO_3D.x,
    PHOTO_3D.y - PHOTO_3D.h / 2 - 10,
    PHOTO_3D.z - 3,
    PHOTO_3D.x,
    FLOOR_Y,
    PHOTO_3D.z - 30,
  );
  const ledge = new Mesh(track(new BoxGeometry(PHOTO_3D.w + 14, 2.4, 6)), wood);
  ledge.position.copy(world(PHOTO_3D.x, bottomY + 2.2, PHOTO_3D.z + 1));
  ctx.scene.add(ledge);
  const board = new Group();
  board.position.copy(world(PHOTO_3D.x, PHOTO_3D.y, PHOTO_3D.z));
  board.rotation.x = -0.06;
  ctx.scene.add(board);
  const mount = new Mesh(
    track(new BoxGeometry(PHOTO_3D.w + 5, PHOTO_3D.h + 5, 1.2)),
    mat('#f5f3ff'),
  );
  mount.position.z = -0.7;
  const photo = new Mesh(
    track(new PlaneGeometry(PHOTO_3D.w, PHOTO_3D.h)),
    track(
      new MeshBasicMaterial({
        map: photoTexture(track, ctx.thumbs[0], ctx.accent, 192, 144),
      }),
    ),
  );
  photo.name = 'photo';
  board.add(mount, photo);
  // A glowing ring on the spot the colour is drawn from.
  const ringMat = track(
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const ring = new Mesh(track(new RingGeometry(2.2, 3.4, 24)), ringMat);
  ring.position.z = 0.3;
  board.add(ring);

  // Pip's stool, spattered with the colours as they come out.
  const stool = new Group();
  stool.name = 'stool';
  stool.position.copy(world(PAINT_PIP.x, FLOOR_Y, PAINT_PIP.z - 2));
  const seat = new Mesh(track(new CylinderGeometry(13, 13, 2.4, 12)), wood);
  seat.position.y = STOOL_H - 1.2;
  stool.add(seat);
  [0, 1, 2, 3].forEach((k) => {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const legMesh = new Mesh(track(new BoxGeometry(2, STOOL_H - 2.4, 2)), wood);
    legMesh.position.set(Math.cos(a) * 9, (STOOL_H - 2.4) / 2, Math.sin(a) * 9);
    stool.add(legMesh);
  });
  palette.forEach((c, i) => {
    const dab = new Mesh(
      track(new CircleGeometry(1 + hash(i + 12) * 0.9, 7)),
      track(new MeshBasicMaterial({ color: c })),
    );
    const a = hash(i + 20) * Math.PI * 2;
    dab.position.set(Math.cos(a) * 12.4, STOOL_H - 1.2, Math.sin(a) * 12.4);
    dab.lookAt(
      dab.position
        .clone()
        .multiplyScalar(2)
        .setY(STOOL_H - 1.2),
    );
    stool.add(dab);
  });
  ctx.scene.add(stool);

  // A shelf on the back wall: a jar of brushes and a couple of spare tins.
  const shelf = new Group();
  shelf.name = 'shelf';
  shelf.position.copy(world(246, 52, -34));
  const plank = new Mesh(track(new BoxGeometry(78, 2.4, 10)), wood);
  shelf.add(plank);
  [-30, 30].forEach((x) => {
    const bracket = new Mesh(track(new BoxGeometry(2, 7, 7)), wood);
    bracket.position.set(x, -4.4, -1);
    shelf.add(bracket);
  });
  const jar = new Mesh(
    track(new CylinderGeometry(4.6, 4.2, 10, 12, 1, true)),
    track(
      new MeshStandardMaterial({
        color: '#dff1ff',
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  jar.position.set(-22, 6.2, 0);
  shelf.add(jar);
  [-1.8, 0.4, 2.2].forEach((dx, k) => {
    const handle = new Mesh(track(new CylinderGeometry(0.6, 0.8, 16, 6)), wood);
    handle.position.set(-22 + dx, 11, (k - 1) * 1.2);
    handle.rotation.z = dx * 0.1;
    const bristle = new Mesh(
      track(new ConeGeometry(1, 3.4, 6)),
      track(new MeshStandardMaterial({ color: hexes[k % n] ?? '#ffc857', roughness: 0.6 })),
    );
    bristle.position.set(0, 9.4, 0);
    handle.add(bristle);
    shelf.add(handle);
  });
  const spareTin = mat('#cfcae3', { roughness: 0.45, metalness: 0.35 });
  [
    [4, 0.8],
    [18, 0.7],
  ].forEach(([x = 0, k = 1], i) => {
    const tinMesh = new Mesh(track(new CylinderGeometry(6 * k, 6 * k, 10 * k, 12)), spareTin);
    tinMesh.position.set(x, 1.2 + 5 * k, 0);
    const lidMesh = new Mesh(
      track(new CylinderGeometry(6.4 * k, 6.4 * k, 1.2, 12)),
      track(new MeshStandardMaterial({ color: hexes[(i + 2) % n] ?? '#7c5cff', roughness: 0.4 })),
    );
    lidMesh.position.set(x, 1.2 + 10 * k + 0.6, 0);
    shelf.add(tinMesh, lidMesh);
  });
  ctx.scene.add(shelf);

  // The cans.
  const tin = mat('#d9d5ea', { roughness: 0.45, metalness: 0.35, side: DoubleSide });
  const rimMat = mat('#a9a3c7', { roughness: 0.4, metalness: 0.5 });
  const cans = palette.map((c, i) => {
    const built = buildCan(track, tin, rimMat, c);
    built.can.name = `can-${i}`;
    built.can.position.copy(world(can3dX(i, n), FLOOR_Y, 0));
    ctx.scene.add(built.can);
    return { ...built, lidY: 40, lidV: 0, fullAt: -1, level: 0 };
  });

  // Pip, its hat, the dropper and the deck of chips.
  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  buildHat(fox, track, hexes);
  const dropper = buildDropper(track, ctx.accent);
  fox.gripL.add(dropper.tool.group);

  const deck = new Group();
  deck.name = 'chip-deck';
  deck.scale.setScalar(1.3);
  fox.gripR.add(deck);
  const card = mat('#fbf9ff', { flatShading: false });
  const blank = new Color('#e7e3f3');
  const chips = palette.map((c, i) => {
    const pivot = new Group();
    pivot.position.z = 0.4 + i * 0.12;
    const back = new Mesh(track(new BoxGeometry(3.6, 13, 0.14)), card);
    back.position.y = 7;
    const swatchMat = track(new MeshBasicMaterial({ color: blank.clone() }));
    const swatch = new Mesh(track(new PlaneGeometry(3, 8.4)), swatchMat);
    swatch.position.set(0, 8.6, 0.09);
    pivot.add(back, swatch);
    deck.add(pivot);
    return { pivot, swatch, swatchMat, color: c, took: -1 };
  });

  // Paint in flight, splashes, specks drawn up into the glass, a coloured glow at the can, finale sparkles.
  const stream = buildPoints(STREAM, 4.6, palette[0] ?? ctx.accent, track, false);
  ctx.scene.add(stream.points);
  const splash = buildPoints(SPLASH, 3, palette[0] ?? ctx.accent, track, false);
  ctx.scene.add(splash.points);
  const motes = buildPoints(MOTES, 4, palette[0] ?? ctx.accent, track, true);
  ctx.scene.add(motes.points);
  const sparkles = buildPoints(SPARKLES, 5, new Color('#fff4c9'), track, true);
  ctx.scene.add(sparkles.points);
  const glow = new PointLight('#ffffff', 0, 90, 1.6);
  ctx.scene.add(glow);

  const tipW = new Vector3();
  const target = new Vector3();
  const aim = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const mouth = new Vector3();
  const spotW = new Vector3();
  let finaleFor = -1;
  let lastLevelSum = -1;
  let headY = 0;
  let headX = 0;

  /** Tip target and aim for a squirt into can i: held out toward the cans, pointing at it and a little up. */
  const squirtPose = (i: number, outTip: Vector3, outAim: Vector3) => {
    const f = i / Math.max(1, n - 1);
    // Further cans: held a touch higher and further out, and tipped up more for the longer arc.
    outTip.set(178 + f * 6, -(102 - f * 6), 24);
    return outAim.set(1, 0.1 + f * 0.15, -0.2).normalize();
  };
  /** Tip target and aim for sipping colour i from the photo. */
  const sipPose = (i: number, outTip: Vector3, outAim: Vector3) => {
    const s = spotOf(i);
    world(s.x, s.y, s.z, outTip);
    // Pointing into the photo from up and to the right, like a pen to paper.
    outAim.set(-0.7, -0.4, -0.6).normalize();
    return outAim;
  };

  return {
    update(progress, t, dt) {
      const trip = dropperTrip(progress, n);
      const step: DropperStep = trip.step;
      const finale = step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = paintFinale(Math.max(0, finaleFor));
      const color = palette[trip.can] ?? ctx.accent;

      // Pip turns between the photo and the cans, and hops in the finale.
      fox.root.position.copy(world(PAINT_PIP.x, FLOOR_Y - STOOL_H - beats.hop * 7, PAINT_PIP.z));
      fox.root.rotation.set(0.04, turnAt(trip) - beats.cheer * 0.5, 0);
      aliveness(fox, t, 0, 0);
      fox.body.rotation.x = step === 'sip' ? 0.1 : step === 'squirt' ? 0.06 : 0.02;
      fox.root.updateMatrixWorld(true);

      // The dropper: where its tip goes and which way it points this frame.
      let squeeze = 0;
      if (
        step === 'intro' ||
        step === 'reach' ||
        step === 'sip' ||
        step === 'swing' ||
        step === 'squirt'
      ) {
        if (step === 'intro') {
          target.copy(READY_TIP);
          aim.copy(READY_AIM);
        } else if (step === 'reach') {
          // From the last squirt (or from the ready spot) over to the photo, in a little arc.
          if (trip.can === 0) {
            a.copy(READY_TIP);
            b.copy(READY_AIM);
          } else squirtPose(trip.can - 1, a, b);
          sipPose(trip.can, target, aim);
          const e = trip.k * trip.k * (3 - 2 * trip.k);
          target.lerpVectors(a, target, e);
          target.y += Math.sin(e * Math.PI) * 10;
          target.z += Math.sin(e * Math.PI) * 14;
          aim.lerpVectors(b, aim, e).normalize();
          squeeze = e; // squeezed ready, so letting go draws the paint up
        } else if (step === 'sip') {
          sipPose(trip.can, target, aim);
          // The tip rests on the spot, wiggling a touch as the bulb lets go.
          target.x += Math.sin(t * 9) * 0.25;
          squeeze = 1 - trip.k;
        } else if (step === 'swing') {
          sipPose(trip.can, a, b);
          squirtPose(trip.can, target, aim);
          const e = trip.k * trip.k * (3 - 2 * trip.k);
          target.lerpVectors(a, target, e);
          target.y += Math.sin(e * Math.PI) * 12;
          target.z += Math.sin(e * Math.PI) * 16;
          aim.lerpVectors(b, aim, e).normalize();
        } else {
          squirtPose(trip.can, target, aim);
          // Pumping the bulb: small kicks of the paw with each squeeze.
          const pump = Math.sin(t * 14);
          squeeze = 0.75 + pump * 0.2;
          target.y += pump * 0.5;
        }
        reachWithTip(fox, 'L', dropper.tool, target, aim);
      } else if (step === 'wait') {
        squirtPose(n - 1, a, b);
        const e = Math.min(1, trip.k / 0.4);
        target.lerpVectors(a, READY_TIP, e * e * (3 - 2 * e));
        aim.lerpVectors(b, READY_AIM, e).normalize();
        reachWithTip(fox, 'L', dropper.tool, target, aim);
      } else {
        // Finale: the dropper held up, bulb high, with a little wave.
        holdAt(
          fox,
          'L',
          a.set(-15, 26 + Math.sin(finaleFor * 9) * 1.2 * beats.cheer, 6),
          b
            .set(0.25, -1, 0.15)
            .lerp(new Vector3(-0.2, 1, 0.2), beats.cheer)
            .normalize(),
        );
      }
      dropper.paint.color.copy(color);
      dropper.set(finale ? 0 : tubeAt(trip), squeeze);

      // The deck of chips: held at the chest, raised and fanned open in the finale.
      holdAt(
        fox,
        'R',
        a.copy(DECK_PAW).add(b.set(6 * beats.fan, 8 * beats.fan, -1 * beats.fan)),
        DOWN,
      );
      chips.forEach((chip, i) => {
        const spread = n <= 1 ? 0 : -0.8 + (1.6 * i) / (n - 1);
        chip.pivot.rotation.z = -(spread * beats.fan + (i - (n - 1) / 2) * 0.03 * (1 - beats.fan));
        const full = levelOf(progress, i, n) >= 1;
        if (full && chip.took < 0) chip.took = t;
        if (!full) chip.took = -1;
        chip.swatchMat.color.copy(full ? chip.color : blank);
        const pop = chip.took >= 0 ? Math.max(0, 1 - (t - chip.took) / 0.3) : 0;
        chip.swatch.scale.setScalar(1 + Math.sin(pop * Math.PI) * 0.2);
      });

      // Pip's head follows the work: up at the photo, down at the cans.
      const wantY = step === 'sip' || step === 'reach' ? -0.45 : finale ? 0 : 0.25;
      const wantX = step === 'sip' ? -0.08 : step === 'squirt' ? 0.3 : 0.05;
      headY = follow(headY, wantY, 6, dt);
      headX = follow(headX, wantX, 6, dt);
      fox.head.rotation.set(headX, headY, 0);

      // The cans: paint rises as it is squeezed in, lids drop on when full, a drip runs down.
      let levelSum = 0;
      cans.forEach((c, i) => {
        const level = levelOf(progress, i, n);
        levelSum += level;
        c.level = level;
        c.paint.visible = level > 0.005;
        c.paint.scale.y = Math.max(0.01, level * (CAN_3D.h - 2.2));
        if (level >= 1 && c.fullAt < 0) c.fullAt = t;
        if (level < 1) c.fullAt = -1;
        const wantLid = level >= 1 ? CAN_3D.h + 0.8 : CAN_3D.h + 40;
        const steps = Math.ceil(Math.min(dt, 0.25) / SPRING_STEP);
        for (let k = 0; k < steps; k++) {
          c.lidV += (wantLid - c.lidY) * 220 * SPRING_STEP - c.lidV * 13 * SPRING_STEP;
          c.lidY += c.lidV * SPRING_STEP;
        }
        // A finished scene coming back from the start: put the lid straight back up.
        if (level < 1 && c.lidY < CAN_3D.h + 20) c.lidY = CAN_3D.h + 40;
        c.lid.position.y = c.lidY;
        c.lid.visible = c.lidY < CAN_3D.h + 30;
        const since = c.fullAt >= 0 ? t - c.fullAt : 0;
        c.drip.visible = c.fullAt >= 0;
        c.drip.scale.y = 0.01 + Math.min(1, since / 0.8) * 7;
        const hit = step === 'squirt' && i === trip.can;
        c.can.rotation.z = hit ? Math.sin(t * 22) * 0.025 : 0;
        const splat = splats[i];
        if (splat) {
          const k = level > 0.04 ? Math.min(1, (level - 0.04) * 6) : 0;
          splat.scale.setScalar(Math.max(0.001, k));
        }
      });
      // Back at the start (the lab's "Play again"): reset the chips' pops.
      if (levelSum < lastLevelSum - 0.5) chips.forEach((c) => (c.took = -1));
      lastLevelSum = levelSum;

      // The paint's arc from the tip into the can, with splashes at the can.
      dropper.tool.tip.getWorldPosition(tipW);
      const m = mouthOf(trip.can, n);
      world(m.x, m.y + 1.5, m.z, mouth);
      const pouring = step === 'squirt' && trip.k < 0.97;
      stream.points.visible = pouring;
      splash.points.visible = pouring;
      stream.mat.color.copy(color);
      splash.mat.color.copy(color);
      if (pouring) {
        for (let i = 0; i < STREAM; i++) {
          const u = (t * 2.4 + i / STREAM) % 1;
          const p = squirtArc(tipW, mouth, u);
          stream.set(i, p.x + (hash(i) - 0.5) * 0.8, p.y, p.z);
        }
        for (let i = 0; i < SPLASH; i++) {
          const life = 0.35 + hash(i + 30) * 0.25;
          const k = ((t + hash(i + 40) * life) % life) / life;
          const dir = hash(i + 50) * Math.PI * 2;
          const r = k * (3 + hash(i + 60) * 5);
          splash.set(
            i,
            mouth.x + Math.cos(dir) * r,
            mouth.y + k * 9 - k * k * 12,
            mouth.z + Math.sin(dir) * r,
          );
        }
      }
      stream.done();
      splash.done();
      glow.color.copy(color);
      glow.position.set(mouth.x, mouth.y + 8, mouth.z + 14);
      glow.intensity = pouring ? 500 : follow(glow.intensity, 0, 8, dt);

      // While sipping: a ring glows on the spot and specks of colour rise into the tip.
      const sipping = step === 'sip';
      const s = spotOf(trip.can);
      ring.position.set(s.x - PHOTO_3D.x, -(s.y - PHOTO_3D.y), 0.3);
      ringMat.color.copy(color);
      ringMat.opacity = sipping ? 0.85 : follow(ringMat.opacity, 0, 10, dt);
      ring.scale.setScalar(1 + Math.sin(t * 8) * 0.12);
      motes.points.visible = sipping;
      motes.mat.color.copy(color);
      if (sipping) {
        world(s.x, s.y, s.z + 1, spotW);
        for (let i = 0; i < MOTES; i++) {
          const k = (t * 1.6 + i / MOTES) % 1;
          motes.set(
            i,
            spotW.x + (tipW.x - spotW.x) * k + Math.sin(t * 6 + i) * 1.4 * (1 - k),
            spotW.y + (tipW.y - spotW.y) * k + Math.cos(t * 5 + i) * 1.4 * (1 - k),
            spotW.z + (tipW.z - spotW.z) * k + 1,
          );
        }
        motes.done();
      }

      // Ears prick up while the paint lands and in the finale.
      const perk = finale ? 0.2 : pouring ? 0.12 + Math.sin(t * 14) * 0.04 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Finale sparkles over the lidded cans and the open fan.
      sparkles.points.visible = finale;
      if (finale) {
        for (let i = 0; i < SPARKLES; i++) {
          const k = (finaleFor * 0.7 + hash(i + 70)) % 1;
          sparkles.set(
            i,
            can3dX(0, n) - 10 + hash(i + 80) * (can3dX(n - 1, n) - can3dX(0, n) + 20),
            -(FLOOR_Y - CAN_3D.h - 4) + k * 30,
            6 + hash(i + 90) * 10,
          );
        }
        sparkles.mat.opacity = Math.min(1, finaleFor * 2) * 0.9;
        sparkles.done();
      }
    },
  };
}
