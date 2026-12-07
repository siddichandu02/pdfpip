/*
 * Images to PDF scene in 3D. An open scrapbook leans back on a wooden stand
 * on a craft desk. Pip stands in front of the desk holding the user's photos
 * as a little fan in one paw, a tomato pin cushion strapped to that wrist like
 * a tailor's. For each photo it plucks a pin from the cushion, takes the next
 * print off the fan onto the pin, walks it over, lines it up and pushes the
 * pin home into its slot on the page (a pinch of glitter pops), all in step
 * with the real progress; the fan gets thinner as the book fills. Finale:
 * Pip steps back, the left half of the book swings over and claps shut (a
 * puff of paper dust, the book jumps), a coral ribbon runs down the cover,
 * the bow pops on and Pip cheers among sparkles. The numbers live in
 * scrapbookPlan.ts.
 */
import {
  BoxGeometry,
  CanvasTexture,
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
  Object3D,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { FOREARM, buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reach, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BOOK,
  BOOK_3D,
  BOOK_FLOOR,
  BOOK_SCALE as S,
  BOOK_TURN,
  BOOK_Z,
  DESK_TOP,
  HOME_X,
  PHOTO,
  PIN_LEN,
  RIBBON_X,
  SLOTS,
  SPINE,
  bookFinale,
  bookTrip,
  onPage,
  pinSpot,
  pinnedAt,
  pressLift,
} from './scrapbookPlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const CORAL = new Color('#ff6b8b');
const WOOD = new Color('#a0704e');
const BOTTOM = BOOK.top + BOOK.h;
/** Page block thickness, the cover board under it, and where the left half hinges. */
const BLOCK = 2;
const BOARD = 1;
const TOP = 1.4;
const PIVOT = TOP + 0.6;
/** How deep a pressed pin sinks into the page (world units). */
const SINK = 3;
/** The prints that can wait in the fan at once. */
const FAN = 3;
const GLITTER = 16;
const DUST = 20;
const SPARKS = 18;

/** Little sky, hill and sun pictures for when there are no photos, as in the flat scene. */
const SHOTS = [
  { sky: '#4cc9f0', hill: '#3ddc97', sun: '#ffc857' },
  { sky: '#ff6b8b', hill: '#7c5cff', sun: '#ffc857' },
  { sky: '#ffc857', hill: '#ff6b8b', sun: '#fbf9ff' },
  { sky: '#7c5cff', hill: '#4cc9f0', sun: '#ffc857' },
] as const;

/** A white-bordered print: the user's photo, or a little drawn landscape. */
function printTexture(url: string | undefined, i: number, track: Track) {
  const c = document.createElement('canvas');
  c.width = 88;
  c.height = 100;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  const pad = 8;
  const iw = c.width - pad * 2;
  const ih = c.height - pad - 28;
  g.fillStyle = '#fbf9ff';
  g.fillRect(0, 0, c.width, c.height);
  const shot = SHOTS[i % SHOTS.length] ?? SHOTS[0];
  g.fillStyle = shot.sky;
  g.fillRect(pad, pad, iw, ih);
  g.fillStyle = shot.sun;
  g.beginPath();
  g.arc(pad + iw - 12, pad + 14, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = shot.hill;
  g.beginPath();
  g.moveTo(pad, pad + ih);
  g.lineTo(pad, pad + ih * 0.62);
  g.quadraticCurveTo(pad + iw * 0.3, pad + ih * 0.3, pad + iw * 0.55, pad + ih * 0.65);
  g.quadraticCurveTo(pad + iw * 0.8, pad + ih * 0.45, pad + iw, pad + ih * 0.55);
  g.lineTo(pad + iw, pad + ih);
  g.fill();
  if (url) {
    const img = new Image();
    img.onload = () => {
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
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  return tex;
}

/** The front cover's outside: cloth in the accent, stitched edge, a label panel and a heart. */
function coverTexture(accent: Color, track: Track) {
  const c = document.createElement('canvas');
  c.width = 120;
  c.height = 112;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  const cloth = accent.clone().lerp(new Color('#1b1033'), 0.22);
  g.fillStyle = `#${cloth.getHexString()}`;
  g.fillRect(0, 0, c.width, c.height);
  // A faint weave.
  g.globalAlpha = 0.08;
  g.fillStyle = '#ffffff';
  for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1);
  g.globalAlpha = 0.5;
  g.strokeStyle = '#fbf9ff';
  g.lineWidth = 2;
  g.setLineDash([5, 4]);
  g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.setLineDash([]);
  g.globalAlpha = 1;
  g.fillStyle = `#${accent.clone().lerp(new Color('#ffffff'), 0.7).getHexString()}`;
  g.fillRect(30, 26, 64, 44);
  g.fillStyle = '#ff6b8b';
  g.beginPath();
  g.moveTo(62, 60);
  g.bezierCurveTo(46, 50, 44, 38, 54, 36);
  g.bezierCurveTo(58, 35, 61, 38, 62, 41);
  g.bezierCurveTo(63, 38, 66, 35, 70, 36);
  g.bezierCurveTo(80, 38, 78, 50, 62, 60);
  g.fill();
  return tex;
}

/** A push pin: a round head on top (at the origin), the shaft down to its point. */
function buildPin(track: Track, head: Material, steel: Material) {
  const pin = new Group();
  const knob = new Mesh(track(new SphereGeometry(1, 8, 6)), head);
  knob.scale.set(1, 0.75, 1);
  const collar = new Mesh(track(new CylinderGeometry(0.75, 0.55, 0.9, 8)), head);
  collar.position.y = -0.8;
  const shaft = new Mesh(track(new CylinderGeometry(0.14, 0.05, PIN_LEN - 1.2, 5)), steel);
  shaft.position.y = -1.2 - (PIN_LEN - 1.2) / 2;
  pin.add(knob, collar, shaft);
  return pin;
}

/** Which way an object's top (+y) points in the world. */
function normalOf(o: Object3D, out: Vector3) {
  return out.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new Quaternion()));
}

/** A box stretched from a to b (both world points), for the stand's legs. */
function beam(a: Vector3, b: Vector3, w: number, mat: Material, track: Track) {
  const len = a.distanceTo(b);
  const geo = track(new BoxGeometry(w, w, len));
  const mesh = new Mesh(geo, mat);
  mesh.position.lerpVectors(a, b, 0.5);
  mesh.lookAt(b);
  return mesh;
}

/** The tomato pin cushion with a few spare pins stuck in it, worn on Pip's wrist. */
function buildCushion(track: Track, head: Material, steel: Material) {
  const cushion = new Group();
  cushion.name = 'pin-cushion';
  const tomato = new Mesh(
    track(new IcosahedronGeometry(5, 1)),
    track(new MeshStandardMaterial({ color: '#e8475f', roughness: 0.75, flatShading: true })),
  );
  tomato.scale.set(1, 0.68, 1);
  const leaf = new Mesh(
    track(new ConeGeometry(2.6, 1.6, 5)),
    track(new MeshStandardMaterial({ color: '#3ddc97', roughness: 0.8, flatShading: true })),
  );
  leaf.position.y = 3.6;
  cushion.add(tomato, leaf);
  // Spare pins leaning out of the top, heads up.
  [
    [-2.4, 2.6, 1.2, -0.5],
    [2.2, 2.8, 0.6, 0.45],
    [0.4, 3.2, -2, -0.2],
    [-0.8, 2.4, 2.8, 0.3],
  ].forEach(([x = 0, y = 0, z = 0, tilt = 0]) => {
    const pin = buildPin(track, head, steel);
    pin.position.set(x, y + PIN_LEN * 0.55, z);
    pin.rotation.set(tilt * 0.6, 0, tilt);
    pin.scale.setScalar(0.9);
    cushion.add(pin);
  });
  return cushion;
}

/** The desk and the book stand. */
function buildDesk(ctx: PilotContext) {
  const { track } = ctx;
  const desk = new Group();
  const wood = track(new MeshStandardMaterial({ color: WOOD, roughness: 0.8, flatShading: true }));
  const darkWood = track(
    new MeshStandardMaterial({
      color: WOOD.clone().lerp(INK, 0.35),
      roughness: 0.85,
      flatShading: true,
    }),
  );
  const top = new Mesh(track(new BoxGeometry(160, 5, 52)), wood);
  top.position.set(219, -(DESK_TOP + 2.5), -10);
  const apron = new Mesh(track(new BoxGeometry(156, 12, 2)), darkWood);
  apron.position.set(219, -(DESK_TOP + 11), 14.5);
  desk.add(top, apron);

  // The stand: a board behind the open covers, a lip at the bottom, two legs to the desk.
  const lean = BOOK_3D.lean;
  const board = new Mesh(track(new BoxGeometry(126, BOOK.h + 4, 1.5)), darkWood);
  const mid = onPage(SPINE, BOTTOM - BOOK.h / 2, -BOARD - 1.4);
  board.position.set(mid.x, mid.y, mid.z);
  board.rotation.x = -lean;
  const lipAt = onPage(SPINE, BOTTOM + 1.2, 0);
  const lip = new Mesh(track(new BoxGeometry(128, 2.4, 6)), wood);
  lip.position.set(lipAt.x, lipAt.y, lipAt.z + 0.6);
  lip.rotation.x = -lean;
  desk.add(board, lip);
  [SPINE - 44, SPINE + 44].forEach((x) => {
    const hi = onPage(x, BOOK.top + 14, -BOARD - 2);
    const a = new Vector3(hi.x, hi.y, hi.z);
    const b = world(x, DESK_TOP, BOOK_3D.z - 30);
    desk.add(beam(a, b, 2.4, darkWood, track));
  });

  return desk;
}

/** Builds the Images to PDF scene's 3D cast and returns its per-frame update. */
export function scrapbookPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  ctx.scene.add(buildDesk(ctx));
  const steel = track(
    new MeshStandardMaterial({ color: '#d9d4ea', roughness: 0.3, metalness: 0.7 }),
  );
  const pinHead = track(
    new MeshStandardMaterial({ color: CORAL, roughness: 0.35, flatShading: true }),
  );

  // The open book, leaning back from its bottom edge at the spine.
  const book = new Group();
  book.name = 'scrapbook';
  const base = onPage(SPINE, BOTTOM, 0);
  const bookHome = new Vector3(base.x, base.y, base.z);
  book.position.copy(bookHome);
  book.rotation.x = -BOOK_3D.lean;
  ctx.scene.add(book);
  const coverMat = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(new Color('#1b1033'), 0.22),
      roughness: 0.7,
      flatShading: true,
    }),
  );
  const leafMat = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(PAPER, 0.9),
      roughness: 0.9,
      flatShading: true,
    }),
  );
  const gutter = track(
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  const coverW = BOOK.page + 3;
  const coverH = BOOK.h + 5;

  /** One half of the book: the cover board, the page block and the shadow by the spine. */
  const half = (side: 1 | -1, z0: number) => {
    const g = new Group();
    const cover = new Mesh(track(new BoxGeometry(coverW, coverH, BOARD)), coverMat);
    cover.position.set((side * coverW) / 2, BOOK.h / 2, z0 - BLOCK - BOARD / 2);
    const block = new Mesh(track(new BoxGeometry(BOOK.page, BOOK.h, BLOCK)), leafMat);
    block.position.set((side * BOOK.page) / 2, BOOK.h / 2, z0 - BLOCK / 2);
    const shade = new Mesh(track(new PlaneGeometry(5, BOOK.h)), gutter);
    shade.position.set(side * 2.5, BOOK.h / 2, z0 + 0.03);
    g.add(cover, block, shade);
    return g;
  };
  const right = half(1, TOP);
  right.name = 'book-right';
  book.add(right);
  const left = half(-1, TOP - PIVOT);
  left.name = 'book-left';
  left.position.z = PIVOT;
  book.add(left);
  // The cover's outside, on the back of the left half: it faces the viewer once shut.
  const outside = new Mesh(
    track(new PlaneGeometry(coverW, coverH)),
    track(new MeshStandardMaterial({ map: coverTexture(ctx.accent, track), roughness: 0.75 })),
  );
  outside.rotation.y = Math.PI;
  outside.position.set(-coverW / 2, BOOK.h / 2, TOP - PIVOT - BLOCK - BOARD - 0.05);
  left.add(outside);

  // A slot for each photo on its half: the pin's spot, lying in the page, tilted like the flat print.
  const lay = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  const slots = SLOTS.map((s, i) => {
    const spot = pinSpot(i);
    const anchor = new Object3D();
    anchor.name = `slot-${i}`;
    const lx = spot.x - SPINE;
    const onLeft = lx < 0;
    anchor.position.set(lx, BOTTOM - spot.y, (onLeft ? TOP - PIVOT : TOP) + 0.12 + i * 0.03);
    anchor.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), (-s.r * Math.PI) / 180).multiply(lay);
    (onLeft ? left : right).add(anchor);
    return anchor;
  });

  // The prints: photo on a thin card hanging from its pin spot, a soft shadow, and its own pin once in.
  const photoGeo = track(new PlaneGeometry(PHOTO.w, PHOTO.h));
  photoGeo.rotateX(-Math.PI / 2);
  photoGeo.translate(0, 0, PHOTO.h / 2 - 2);
  const shadowGeo = photoGeo.clone();
  track(shadowGeo);
  const shadowMat = track(
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  const prints = SLOTS.map((_, i) => {
    const g = new Group();
    g.name = `print-${i}`;
    const url = ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined;
    const photo = new Mesh(
      photoGeo,
      track(
        new MeshStandardMaterial({
          map: printTexture(url, i, track),
          roughness: 0.55,
          side: DoubleSide,
        }),
      ),
    );
    photo.position.y = 0.05;
    const shadow = new Mesh(shadowGeo, shadowMat);
    shadow.position.set(0.8, -0.05, 1.2);
    const pin = buildPin(track, pinHead, steel);
    pin.scale.setScalar(S);
    pin.position.y = PIN_LEN * S - SINK;
    pin.name = `print-pin-${i}`;
    g.add(shadow, photo, pin);
    ctx.scene.add(g);
    return { g, pin, shadow };
  });

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, BOOK_TURN, 0);
  ctx.scene.add(fox.root);
  // The cushion rides on the left forearm, just above the paw holding the fan.
  const cushion = buildCushion(track, pinHead, steel);
  cushion.scale.setScalar(0.5);
  cushion.position.set(0, -FOREARM + 3, 2.2);
  cushion.rotation.x = Math.PI / 2 - 0.3;
  fox.elbowL.add(cushion);
  const cushionTop = new Object3D();
  cushionTop.position.set(0, 4, 0);
  cushion.add(cushionTop);

  // The pin in the right paw, point out of the fist, and where a print rides on it.
  const holder = new Group();
  const pawPin = buildPin(track, pinHead, steel);
  pawPin.position.y = -1.2;
  holder.add(pawPin);
  const tip = new Object3D();
  tip.name = 'pin-tip';
  tip.position.y = -1.2 - PIN_LEN;
  holder.add(tip);
  const ride = new Object3D();
  ride.position.y = -1.2 - PIN_LEN + SINK / S;
  holder.add(ride);
  fox.gripR.add(holder);
  const pinTool: Tool = { group: holder, tip };

  // The fan of waiting prints in the left paw (the grip faces the world straight while holding).
  const fan = Array.from({ length: FAN }, (_, j) => {
    const a = new Object3D();
    a.position.set((j - 1) * 1.6, 0.6, -0.4 * j);
    a.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), (j - 1) * 0.28).multiply(lay);
    fox.gripL.add(a);
    return a;
  });

  // The finale's ribbon and bow on the shut cover.
  const ribbonMat = track(
    new MeshStandardMaterial({ color: CORAL, roughness: 0.45, flatShading: true }),
  );
  // The cover's outside once shut: the left half turned over its hinge.
  const shutZ = PIVOT - (TOP - PIVOT - BLOCK - BOARD);
  const ribbonGeo = track(new BoxGeometry(4, coverH + 1, 0.4));
  ribbonGeo.translate(0, -(coverH + 1) / 2, 0);
  const ribbon = new Mesh(ribbonGeo, ribbonMat);
  ribbon.name = 'ribbon';
  ribbon.position.set(RIBBON_X - SPINE, BOOK.h + 3, shutZ + 0.3);
  ribbon.visible = false;
  book.add(ribbon);
  const bow = new Group();
  bow.name = 'bow';
  const loopGeo = track(new TorusGeometry(3, 1, 6, 12));
  [-1, 1].forEach((s) => {
    const loop = new Mesh(loopGeo, ribbonMat);
    loop.scale.set(1, 0.62, 0.5);
    loop.position.x = s * 3.4;
    loop.rotation.z = s * 0.25;
    const tail = new Mesh(track(new BoxGeometry(1.8, 7, 0.4)), ribbonMat);
    tail.position.set(s * 2, -4.5, -0.2);
    tail.rotation.z = s * 0.35;
    bow.add(loop, tail);
  });
  const knot = new Mesh(
    track(new IcosahedronGeometry(1.7, 0)),
    track(
      new MeshStandardMaterial({
        color: CORAL.clone().lerp(INK, 0.25),
        roughness: 0.5,
        flatShading: true,
      }),
    ),
  );
  bow.add(knot);
  bow.position.set(RIBBON_X - SPINE, BOOK.h - 9, shutZ + 1.4);
  bow.visible = false;
  book.add(bow);

  // Glitter when a pin goes in, paper dust when the book claps, sparkles at the end.
  const glitter = buildPoints(GLITTER, 3, new Color('#ffe08a'), track, true);
  glitter.points.visible = false;
  ctx.scene.add(glitter.points);
  const dust = buildPoints(DUST, 3.2, PAPER.clone(), track, true);
  dust.mat.blending = NormalBlending;
  dust.points.visible = false;
  ctx.scene.add(dust.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const normal = new Vector3(0, Math.sin(BOOK_3D.lean), Math.cos(BOOK_3D.lean));
  const target = new Vector3();
  const aim = new Vector3();
  const tmp = new Vector3();
  const q = new Quaternion();
  const q2 = new Quaternion();
  const v = new Vector3();
  const v2 = new Vector3();
  const unit = new Vector3();
  const FAN_PAW = new Vector3(-3, 17, 9);
  const CARRY_PAW = new Vector3(5, 22, 9);
  const DOWN = new Vector3(0, -1, 0);
  let x = HOME_X;
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let lastPinned = 0;
  let glitterAt = -10;
  const glitterSpot = new Vector3();

  /** Puts a print exactly where an anchor is in the world (at its true size). */
  const place = (print: Group, anchor: Object3D) => {
    anchor.updateWorldMatrix(true, false);
    anchor.matrixWorld.decompose(print.position, print.quaternion, unit);
    print.scale.setScalar(1);
  };

  return {
    update(progress, t, dt) {
      const trip = bookTrip(progress);
      const finale = trip.act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = bookFinale(Math.max(0, finaleFor));
      const pinned = pinnedAt(progress);
      if (!finale) from = null;

      // A pin just went in: a pinch of glitter where it landed.
      if (pinned > lastPinned) {
        const s = pinSpot(pinned - 1);
        const w = onPage(s.x, s.y, 2);
        glitterSpot.set(w.x, w.y, w.z);
        glitterAt = t;
      }
      lastPinned = pinned;

      // The book: the left half swings over and claps, and the whole book jumps a touch.
      left.rotation.y = Math.PI * (finale ? beats.close : 0);
      book.position.copy(bookHome);
      book.position.y += finale ? beats.jolt * 2.2 : 0;
      book.updateMatrixWorld(true);

      // Pip shuffles along the floor in front of the desk.
      const goal = trip.standX;
      const before = x;
      x = follow(x, goal, finale ? 5 : 10, dt);
      if (!finale) x = Math.min(goal + 3, Math.max(goal - 3, x));
      walked += Math.abs(x - before);
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      fox.root.position.copy(world(x, BOOK_FLOOR - (finale ? beats.hop * 6 : 0), BOOK_Z));
      // Once the book is shut, Pip turns round to the viewer to cheer.
      fox.root.rotation.y = BOOK_TURN - (BOOK_TURN - 0.15) * (finale ? beats.ribbon : 0);
      aliveness(fox, t, walked, speed);
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Left paw: the fan of waiting prints held by the tummy, the grip square to the world.
      holdAt(fox, 'L', FAN_PAW, DOWN, new Vector3(-0.6, -1, -0.2));

      // Right paw: pluck a pin, take the next print, carry it over, press it in.
      let holding = false;
      let carrying = false;
      const k = trip.k;
      if (trip.act === 'fetch') {
        holding = k > 0.4;
        carrying = k > 0.78;
        if (k < 0.55) {
          // Reach down to the cushion and pull a pin out.
          const dip = Math.sin(Math.min(1, k / 0.55) * Math.PI);
          cushionTop.getWorldPosition(target);
          target.addScaledVector(normalOf(cushion, tmp), (1 - dip) * 6);
          fox.body.worldToLocal(target);
          reach(fox, 'R', target);
        } else {
          // Across to the fan, push the pin through the top print and lift it off.
          const at = Math.sin(Math.min(1, (k - 0.55) / 0.45) * Math.PI);
          target.copy(FAN_PAW).add(tmp.set(2.5, 1.5 + (1 - at) * 4, 2));
          reach(fox, 'R', target);
        }
        fox.root.updateMatrixWorld(true);
      } else if (trip.act === 'carry') {
        holding = true;
        carrying = true;
        // Held up and pointed at the book; the print sways a little with each step.
        aim.set(0.45, -0.35 + Math.sin(walked * 0.16) * 0.06, -0.8).normalize();
        holdAt(fox, 'R', CARRY_PAW, aim);
      } else if (trip.act === 'press') {
        holding = true;
        carrying = true;
        const s = pinSpot(trip.i);
        const w = onPage(s.x, s.y, pressLift(k) - SINK);
        target.set(w.x, w.y, w.z);
        aim
          .copy(normal)
          .negate()
          .add(tmp.set(0.18, -0.12, 0))
          .normalize();
        if (k > 0.6 && k < 0.9) aim.x += Math.sin(t * 30) * 0.015;
        reachWithTip(fox, 'R', pinTool, target, aim);
      } else {
        // Finale: paws free, a step back to watch the book shut, then a cheer.
        fox.armR.rotation.set(-0.12, 0, 0.16);
        fox.elbowR.rotation.set(-0.3, 0, 0);
      }
      pawPin.visible = holding;

      if (finale && from) {
        const now = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, now, finaleFor / 0.3);
        if (beats.cheer > 0) {
          const before2 = snapshot(fox);
          cheer(fox, t);
          mixPose(fox, before2, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);

      // The prints: pinned ones in their slots, the current one on the pin, the rest in the fan.
      prints.forEach((pr, i) => {
        pr.g.visible = true;
        pr.pin.visible = i < pinned;
        pr.shadow.visible = i < pinned;
        if (i < pinned) {
          const slot = slots[i];
          if (slot) place(pr.g, slot);
          return;
        }
        if (i === pinned && carrying && !finale) {
          place(pr.g, ride);
          if (trip.act === 'press' && k > 0.55) {
            // Lining up: turn from the pin's angle to the slot's, landing square in it.
            const blend = Math.min(1, (k - 0.55) / 0.3);
            const slot = slots[i];
            slot?.updateWorldMatrix(true, false);
            slot?.matrixWorld.decompose(v, q2, unit);
            q.copy(pr.g.quaternion).slerp(q2, blend * blend * (3 - 2 * blend));
            pr.g.quaternion.copy(q);
            v2.copy(pr.g.position);
            pr.g.position.lerpVectors(v2, v, blend * blend);
          }
          if (trip.act === 'fetch') {
            // Slides up off the fan onto the pin.
            const off = Math.min(1, (k - 0.78) / 0.15);
            const a = fan[0];
            a?.updateWorldMatrix(true, false);
            a?.matrixWorld.decompose(v, q2, unit);
            pr.g.position.lerpVectors(v, pr.g.position, off);
            pr.g.quaternion.slerpQuaternions(q2, pr.g.quaternion, off);
          }
          return;
        }
        // Waiting in the fan, the next one in front.
        const j = i - pinned - (carrying ? 1 : 0);
        const a = fan[j];
        pr.g.visible = !finale && j < FAN && !!a;
        if (a && pr.g.visible) place(pr.g, a);
      });

      // Pip watches its paw's work, then the book shutting, then beams at the viewer.
      let look: { x: number; y: number } | null = null;
      if (trip.act === 'fetch') look = { x: x - 4, y: 128 };
      else if (trip.act === 'carry' || trip.act === 'press') look = pinSpot(trip.i);
      else if (beats.cheer < 0.2) look = { x: SPINE, y: BOOK.top + 20 };
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.25, -(look.y - 92) / 110)),
          Math.max(-0.5, Math.min(0.5, (look.x - x) / 140 - 0.2)),
          0,
        );
      } else fox.head.rotation.set(-0.06, -0.2, Math.sin(t * 6) * 0.08);
      const perk = finale ? 0.2 : trip.act === 'press' && k > 0.85 ? 0.12 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Glitter from the pin that just went in.
      const ga = t - glitterAt;
      glitter.points.visible = ga < 0.7;
      if (glitter.points.visible) {
        for (let i = 0; i < GLITTER; i++) {
          const a = hash(i + 3) * Math.PI * 2;
          const r = 2 + ga * (14 + hash(i + 9) * 10);
          glitter.set(
            i,
            glitterSpot.x + Math.cos(a) * r,
            glitterSpot.y + Math.sin(a) * r * 0.8 - ga * ga * 12,
            glitterSpot.z + 3 + hash(i + 5) * 4,
          );
        }
        glitter.mat.opacity = 1 - ga / 0.7;
        glitter.done();
      }

      // Paper dust puffing out of the edges as the book claps.
      const da = finaleFor - 0.5;
      dust.points.visible = finale && da >= 0 && da < 0.9;
      if (dust.points.visible) {
        for (let i = 0; i < DUST; i++) {
          const side = hash(i + 21) < 0.5 ? -1 : 1;
          const along = hash(i + 31);
          const r = da * (16 + hash(i + 41) * 14);
          const edge = onPage(
            SPINE + BOOK.page / 2 + side * (BOOK.page / 2 + 2),
            BOOK.top + along * BOOK.h,
            6,
          );
          dust.set(i, edge.x + side * r, edge.y + da * 8 * hash(i), edge.z + r * 0.4);
        }
        dust.mat.opacity = 0.7 * (1 - da / 0.9);
        dust.done();
      }

      // Ribbon down the cover, then the bow pops on with a little overshoot.
      ribbon.visible = finale && beats.ribbon > 0;
      ribbon.scale.y = Math.max(0.01, beats.ribbon);
      bow.visible = finale && beats.bow > 0;
      if (bow.visible) {
        const b = beats.bow;
        const pop = b < 1 ? Math.sin(b * Math.PI * 0.5) * (1 + 0.35 * Math.sin(b * Math.PI)) : 1;
        bow.scale.setScalar(pop);
        bow.rotation.z = (1 - b) * -0.5 + (b >= 1 ? Math.sin(t * 3) * 0.04 : 0);
      }
      sparks.points.visible = finale && beats.bow > 0.4;
      if (sparks.points.visible) {
        const age = finaleFor - 0.95;
        const c = onPage(SPINE + BOOK.page / 2, BOOK.top + BOOK.h / 2, 10);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 10 + Math.min(1, age * 1.5) * (12 + hash(i + 70) * 22);
          const rise = ((age * 0.4 + hash(i + 90)) % 1) * 10;
          sparks.set(i, c.x + Math.cos(a) * r * 1.3, c.y + Math.sin(a) * r * 0.8 + rise, c.z);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
