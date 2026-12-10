/*
 * Collage scene in 3D. A cork board stands on an easel with a dead string of
 * fairy lights along its top. Pip, in a sweatband, stands on a rag rug to the
 * left with the user's photos fanned in one paw and a cup of darts strapped to
 * that wrist. For each photo it plucks a dart, spears the top print of the
 * fan through its top edge, sights along the dart, winds up and throws: the
 * dart lobs across with the photo fluttering under it and thunks into the
 * photo's spot (it quivers, the photo swings on it, cork crumbs puff), all in
 * step with the real progress, and every photo wakes more bulbs. Finale: a
 * wave of light runs along the string, all the bulbs glow and Pip cheers with
 * a hop among sparkles. The numbers live in boardPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CatmullRomCurve3,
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
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { FOREARM, buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, dotTexture, hash, photoTexture } from './props3d';
import { aliveness, world, type Pilot, type PilotContext } from './pilot';
import {
  BOARD,
  BOARD_3D,
  BOARD_FLOOR,
  BOARD_SCALE as S,
  BOARD_TURN,
  BULBS,
  BULB_COLORS,
  COUNT,
  PIP_X,
  PIP_Z,
  SINK,
  SLOTS,
  boardFinale,
  dartArc,
  dartTrip,
  flightOf,
  litAt,
  onBoard,
  pinSpot,
  pinnedAt,
  swing,
} from './boardPlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
const WOOD = new Color('#8a6a52');
const CORK = new Color('#d6a671');
const BOTTOM = BOARD.y + BOARD.h;
const CX = BOARD.x + BOARD.w / 2;
/** A dart, in model units: grip at the barrel's middle, point this far below it. */
const DART_TIP = 6;
/** The prints that can wait in the fan at once, and how big they are there. */
const FAN = 3;
const FAN_SCALE = 0.6;
const HELD_SCALE = 0.78;
const CRUMBS = 14;
const SPARKS = 18;

/** Body-space paw spots for the throwing (left, front) paw and the fan paw. */
const FAN_PAW = new Vector3(1.5, 17, 9);
const AIM_PAW = new Vector3(-7, 28, 10);
const WIND_PAW = new Vector3(-9.5, 31, -4.5);
const RELEASE_PAW = new Vector3(-9, 27, 11);
const FOLLOW_PAW = new Vector3(-5, 16, 11);
const REST_PAW = new Vector3(-9.5, 9, 4);

/** A dart: steel point down (-y), knurled barrel in the accent, shaft and two crossed flights. */
function buildDart(track: Track, steel: Material, barrel: Material, flight: Material) {
  const g = new Group();
  const point = new Mesh(track(new ConeGeometry(0.32, 2.6, 6)), steel);
  point.rotation.x = Math.PI;
  point.position.y = -DART_TIP + 1.3;
  const body = new Mesh(track(new CylinderGeometry(0.62, 0.5, 3.6, 8)), barrel);
  body.position.y = -1.6;
  const ring = new Mesh(track(new TorusGeometry(0.62, 0.12, 4, 10)), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.7;
  const shaft = new Mesh(track(new CylinderGeometry(0.18, 0.18, 3.4, 5)), steel);
  shaft.position.y = 1.7;
  g.add(point, body, ring, shaft);
  const fin = track(new PlaneGeometry(2.4, 2.8));
  fin.translate(0, 1.4, 0);
  [0, Math.PI / 2].forEach((a) => {
    const f = new Mesh(fin, flight);
    f.position.y = 2.6;
    f.rotation.y = a;
    g.add(f);
  });
  const tip = new Object3D();
  tip.name = 'dart-tip';
  tip.position.y = -DART_TIP;
  g.add(tip);
  return { group: g, tip };
}

/** A box stretched from a to b (both world points), for the easel's legs. */
function beam(a: Vector3, b: Vector3, w: number, mat: Material, track: Track) {
  const mesh = new Mesh(track(new BoxGeometry(w, w, a.distanceTo(b))), mat);
  mesh.position.lerpVectors(a, b, 0.5);
  mesh.lookAt(b);
  return mesh;
}

/** Cork, speckled darker and lighter like the flat pattern. */
function corkTexture(track: Track) {
  return canvasTexture(track, 256, 184, (g) => {
    g.fillStyle = `#${CORK.getHexString()}`;
    g.fillRect(0, 0, 256, 184);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = hash(i) < 0.55 ? '#b98450' : '#eac497';
      g.globalAlpha = 0.35 + hash(i + 7) * 0.5;
      g.beginPath();
      g.arc(hash(i + 1) * 256, hash(i + 2) * 184, 0.6 + hash(i + 3) * 1.4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }).tex;
}

/** A round rag rug: rings of colour, in the accent and Pip's colour. */
function buildRug(ctx: PilotContext) {
  const { track } = ctx;
  const rug = new Group();
  rug.name = 'rag-rug';
  [
    [34, ctx.accent.clone().lerp(PAPER, 0.35)],
    [27, PAPER.clone().lerp(CORK, 0.25)],
    [20, ctx.pip.clone().lerp(PAPER, 0.4)],
    [12, ctx.accent.clone().lerp(INK, 0.15)],
  ].forEach(([r, c], i) => {
    const ring = new Mesh(
      track(new CylinderGeometry(r as number, r as number, 0.8, 28)),
      track(new MeshStandardMaterial({ color: c as Color, roughness: 1, flatShading: true })),
    );
    ring.position.y = 0.4 + i * 0.1;
    rug.add(ring);
  });
  rug.scale.z = 0.45;
  rug.position.copy(world(PIP_X + 4, BOARD_FLOOR, PIP_Z));
  return rug;
}

/** Builds the Collage scene's 3D cast and returns its per-frame update. */
export function boardPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  ctx.scene.add(buildRug(ctx));
  const wood = track(new MeshStandardMaterial({ color: WOOD, roughness: 0.8, flatShading: true }));
  const steel = track(
    new MeshStandardMaterial({ color: '#d9d4ea', roughness: 0.3, metalness: 0.7 }),
  );
  const barrel = track(
    new MeshStandardMaterial({ color: ctx.accent, roughness: 0.35, metalness: 0.3 }),
  );
  const flight = track(
    new MeshStandardMaterial({
      color: ctx.pip.clone().lerp(PAPER, 0.15),
      roughness: 0.6,
      side: DoubleSide,
      flatShading: true,
    }),
  );

  // The board, leaning back from its bottom edge: cork in a wooden frame.
  const board = new Group();
  board.name = 'cork-board';
  const base = onBoard(CX, BOTTOM, 0);
  board.position.set(base.x, base.y, base.z);
  board.rotation.x = -BOARD_3D.lean;
  ctx.scene.add(board);
  const cork = new Mesh(
    track(new PlaneGeometry(BOARD.w, BOARD.h)),
    track(new MeshStandardMaterial({ map: corkTexture(track), roughness: 0.95 })),
  );
  cork.position.set(0, BOARD.h / 2, 0);
  const back = new Mesh(track(new BoxGeometry(BOARD.w, BOARD.h, 2)), wood);
  back.position.set(0, BOARD.h / 2, -1.05);
  board.add(cork, back);
  const rail = (w: number, h: number, x: number, y: number) => {
    const m = new Mesh(track(new BoxGeometry(w, h, 3.4)), wood);
    m.position.set(x, y, 0.4);
    board.add(m);
  };
  rail(BOARD.w + 8, 4, 0, BOARD.h + 2);
  rail(BOARD.w + 8, 4, 0, -2);
  rail(4, BOARD.h, -BOARD.w / 2 - 2, BOARD.h / 2);
  rail(4, BOARD.h, BOARD.w / 2 + 2, BOARD.h / 2);
  // A ledge for chalk and spare pins under the board.
  const ledge = new Mesh(track(new BoxGeometry(BOARD.w - 10, 1.6, 6)), wood);
  ledge.position.set(0, -4.6, 2.4);
  board.add(ledge);

  // The easel: two front legs splayed to the floor, a back leg, a peg on top.
  const legs = new Group();
  legs.name = 'easel';
  [-1, 1].forEach((s) => {
    // Behind the board all the way down: it leans back, so the legs end just behind its foot.
    const top = onBoard(CX + s * (BOARD.w / 2 - 16), BOARD.y + 6, -3);
    const a = new Vector3(top.x, top.y, top.z);
    const b = world(CX + s * (BOARD.w / 2 - 6), BOARD_FLOOR, BOARD_3D.z - 2.5);
    legs.add(beam(a, b, 3, wood, track));
  });
  const peg = onBoard(CX, BOARD.y - 6, -3);
  legs.add(beam(new Vector3(peg.x, peg.y, peg.z), world(CX, BOARD_FLOOR, -34), 2.6, wood, track));
  const crown = new Mesh(track(new BoxGeometry(14, 5, 4)), wood);
  crown.position.set(peg.x, peg.y + 1, peg.z + 1);
  legs.add(crown);
  ctx.scene.add(legs);

  // Each slot's pin spot on the board, turned like the flat print.
  const slots = SLOTS.map((s, i) => {
    const a = new Object3D();
    a.name = `slot-${i}`;
    const p = pinSpot(i);
    a.position.set(p.x - CX, BOTTOM - p.y, 0.35 + i * 0.02);
    a.rotation.z = (-s.r * Math.PI) / 180;
    board.add(a);
    return a;
  });

  // The prints: a white card with the photo, hanging from its top middle.
  const shadowMat = track(
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  const cardMat = track(new MeshStandardMaterial({ color: PAPER, roughness: 0.7 }));
  const prints = SLOTS.map((s, i) => {
    const g = new Group();
    g.name = `photo-${i}`;
    const card = new Mesh(track(new BoxGeometry(s.w, s.h, 0.5)), cardMat);
    card.position.y = -s.h / 2;
    const url = ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined;
    const pic = new Mesh(
      track(new PlaneGeometry(s.w - 4, s.h - 4)),
      track(
        new MeshStandardMaterial({
          map: photoTexture(track, url, ctx.accent, (s.w - 4) * 4, (s.h - 4) * 4),
          roughness: 0.55,
        }),
      ),
    );
    pic.position.set(0, -s.h / 2, 0.27);
    const shadow = new Mesh(track(new PlaneGeometry(s.w, s.h)), shadowMat);
    shadow.position.set(1, -s.h / 2 - 1.4, -0.6);
    g.add(shadow, card, pic);
    ctx.scene.add(g);
    return { g, shadow };
  });

  // One dart per photo for the flight and the board, plus the one in Pip's paw.
  const darts = SLOTS.map((_, i) => {
    const d = buildDart(track, steel, barrel, flight);
    d.group.name = `dart-${i}`;
    d.group.scale.setScalar(S);
    d.group.visible = false;
    ctx.scene.add(d.group);
    return d.group;
  });

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.root.scale.setScalar(S);
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  ctx.scene.add(fox.root);
  const held = buildDart(track, steel, barrel, flight);
  held.group.name = 'held-dart';
  fox.gripL.add(held.group);

  // A sweatband round the brow, its two tails flicking at the back.
  const bandMat = track(
    new MeshStandardMaterial({ color: ctx.accent, roughness: 0.9, flatShading: true }),
  );
  const band = new Group();
  band.name = 'sweatband';
  const loop = new Mesh(track(new TorusGeometry(13.6, 1.5, 5, 18)), bandMat);
  loop.rotation.x = Math.PI / 2;
  loop.scale.set(1.04, 0.46, 1);
  band.add(loop);
  const tails = [-1, 1].map((s) => {
    const tail = new Mesh(track(new BoxGeometry(1.6, 6, 0.5)), bandMat);
    tail.geometry.translate(0, -3, 0);
    tail.position.set(s * 2.2, 0, -6.2);
    band.add(tail);
    return tail;
  });
  band.position.set(0, 22.6, 0.6);
  band.rotation.x = -0.12;
  fox.head.add(band);

  // The cup of darts on the fan paw's forearm, three spares sticking up.
  const cup = new Group();
  cup.name = 'dart-cup';
  const tube = new Mesh(
    track(new CylinderGeometry(2.6, 2.2, 5, 10, 1, true)),
    track(
      new MeshStandardMaterial({
        color: ctx.pip.clone().lerp(INK, 0.35),
        roughness: 0.7,
        side: DoubleSide,
        flatShading: true,
      }),
    ),
  );
  const cupBase = new Mesh(track(new CylinderGeometry(2.2, 2.2, 0.5, 10)), wood);
  cupBase.position.y = -2.4;
  cup.add(tube, cupBase);
  const spares = [-1, 0, 1].map((j) => {
    const d = buildDart(track, steel, barrel, flight);
    d.group.scale.setScalar(0.62);
    d.group.position.set(j * 1.1, 1.2, (j % 2) * 0.6);
    d.group.rotation.z = j * 0.18;
    cup.add(d.group);
    return d.group;
  });
  cup.position.set(0, -FOREARM + 4.5, 2.4);
  cup.rotation.x = Math.PI / 2 - 0.35;
  fox.elbowR.add(cup);
  const cupTop = new Object3D();
  cupTop.position.y = 4;
  cup.add(cupTop);

  // The string of lights: a wire through the bulbs' sockets and over the frame's corners.
  const bulbAt = BULBS.map((b) => {
    const w = onBoard(b.x, b.y + 3.4, 3.2);
    return new Vector3(w.x, w.y, w.z);
  });
  const wirePts = [
    onBoard(BOARD.x - 3, BOARD.y + 2, 2.5),
    ...BULBS.map((b) => onBoard(b.x, b.y, 3.2)),
    onBoard(BOARD.x + BOARD.w + 3, BOARD.y + 2, 2.5),
  ].map((p) => new Vector3(p.x, p.y, p.z));
  const wire = new Mesh(
    track(new TubeGeometry(new CatmullRomCurve3(wirePts), 80, 0.35, 4)),
    track(new MeshStandardMaterial({ color: '#3b3358', roughness: 0.6 })),
  );
  wire.name = 'light-string';
  ctx.scene.add(wire);
  const socketGeo = track(new CylinderGeometry(0.7, 0.7, 1.6, 6));
  const bulbGeo = track(new SphereGeometry(1.7, 10, 8));
  const glowGeo = track(new PlaneGeometry(14, 14));
  const glowMap = dotTexture(track);
  const bulbs = bulbAt.map((at, i) => {
    const color = new Color(BULB_COLORS[i % BULB_COLORS.length]);
    const mat = track(
      new MeshStandardMaterial({
        color: color.clone().lerp(new Color('#6c6590'), 0.65),
        emissive: color,
        emissiveIntensity: 0,
        roughness: 0.3,
      }),
    );
    const bulb = new Mesh(bulbGeo, mat);
    bulb.name = `bulb-${i}`;
    bulb.scale.set(1, 1.3, 1);
    bulb.position.copy(at);
    const socket = new Mesh(socketGeo, wire.material as Material);
    socket.position.set(at.x, at.y + 2.6, at.z);
    const glowMat = track(
      new MeshBasicMaterial({
        color,
        map: glowMap,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    const glow = new Mesh(glowGeo, glowMat);
    glow.position.set(at.x, at.y, at.z + 1.5);
    glow.renderOrder = 5;
    ctx.scene.add(bulb, socket, glow);
    return { mat, glowMat, glow, color };
  });
  const warm = new PointLight('#ffd9a0', 0, 150, 1.6);
  warm.position.copy(world(CX, BOARD.y + 14, 26));
  ctx.scene.add(warm);

  // Cork crumbs where a dart goes in, and sparkles at the end.
  const crumbs = buildPoints(CRUMBS, 2.4, CORK.clone().lerp(INK, 0.15), track, false);
  crumbs.mat.blending = NormalBlending;
  crumbs.points.visible = false;
  ctx.scene.add(crumbs.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const UP = new Vector3(0, 1, 0);
  const DOWN = new Vector3(0, -1, 0);
  const target = new Vector3();
  const aim = new Vector3();
  const paw = new Vector3();
  const from = new Vector3();
  const tmp = new Vector3();
  const q = new Quaternion();
  const unit = new Vector3();
  const arc = { x: 0, y: 0, z: 0 };
  const arc2 = { x: 0, y: 0, z: 0 };
  /** When each photo landed (seconds), for its swing and its dart's quiver. */
  const landedAt: number[] = SLOTS.map(() => -10);
  let lastPinned = 0;
  let crumbAt = -10;
  const crumbSpot = new Vector3();
  let finaleFor = -1;
  let start: ArmPose | null = null;

  /** Where photo i's dart point goes in: just behind the cork at its pin spot. */
  const pinWorld = (i: number, out: Vector3) => {
    const s = pinSpot(i);
    const w = onBoard(s.x, s.y, 0.35 - SINK);
    return out.set(w.x, w.y, w.z);
  };
  /**
   * The dart's point as it is let go: the paw at RELEASE_PAW, pointing at the
   * spot (a little high, for the lob). Worked out once with Pip in its
   * throwing stance, so the darts in the cork stay put when Pip hops later.
   */
  fox.root.position.copy(world(PIP_X, BOARD_FLOOR, PIP_Z));
  fox.root.rotation.set(0.04, BOARD_TURN, 0);
  fox.body.position.y = 9;
  fox.root.updateMatrixWorld(true);
  const releases = SLOTS.map((_, i) => {
    const at = fox.body.localToWorld(RELEASE_PAW.clone());
    const dir = pinWorld(i, new Vector3()).sub(at).normalize();
    dir.y += 0.3;
    return at.addScaledVector(dir.normalize(), DART_TIP * S);
  });
  const releaseTip = (i: number, out: Vector3) => out.copy(releases[i] ?? releases[0] ?? out);
  /** Puts photo i's dart along its flight (e from 0 to 1) and returns the point. */
  const flyDart = (i: number, e: number) => {
    const d = darts[i];
    if (!d) return;
    const a = releaseTip(i, tmp);
    const b = pinWorld(i, target);
    dartArc(a, b, e, arc);
    // Points along its path: the next bit of the arc (the last bit, once in).
    const e2 = Math.min(1, e + 0.03);
    const e1 = e2 - 0.03;
    dartArc(a, b, e1, arc);
    dartArc(a, b, e2, arc2);
    unit.set(arc2.x - arc.x, arc2.y - arc.y, arc2.z - arc.z).normalize();
    dartArc(a, b, e, arc);
    d.quaternion.setFromUnitVectors(DOWN, unit);
    // The dart's grip sits behind its point.
    d.position.set(arc.x, arc.y, arc.z).addScaledVector(unit, -DART_TIP * S);
    d.visible = true;
  };
  /** Hangs a print by its top middle from a point, upright, with a flutter. */
  const hang = (print: Group, at: Vector3, tilt: number, scale: number) => {
    print.position.copy(at);
    print.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), tilt);
    print.scale.setScalar(scale);
  };
  /** The dart's shaft just behind the point, where a speared print rides. */
  const ride = (dart: Object3D, out: Vector3) => {
    dart.updateWorldMatrix(true, false);
    return out.set(0, -DART_TIP + 1.2, 0.6).applyMatrix4(dart.matrixWorld);
  };

  return {
    update(progress, t, dt) {
      const trip = dartTrip(progress);
      const finale = trip.act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = boardFinale(Math.max(0, finaleFor));
      const pinned = pinnedAt(progress);
      const lit = litAt(progress);
      if (!finale) start = null;

      // A dart just went in: note when (for the swing) and puff crumbs. Started over: all down.
      if (pinned < lastPinned) landedAt.fill(-10);
      for (let i = lastPinned; i < pinned; i++) {
        landedAt[i] = t;
        const s = pinSpot(i);
        const w = onBoard(s.x, s.y, 1);
        crumbSpot.set(w.x, w.y, w.z);
        crumbAt = t;
      }
      lastPinned = pinned;

      // Pip stands its ground on the rug, hopping in the finale and turning to the viewer.
      fox.root.position.copy(world(PIP_X, BOARD_FLOOR - (finale ? beats.hop * 7 : 0), PIP_Z));
      fox.root.rotation.set(0.04, BOARD_TURN - (finale ? beats.cheer * 0.75 : 0), 0);
      aliveness(fox, t, 0, 0);
      fox.root.updateMatrixWorld(true);
      if (finale && !start) start = snapshot(fox);

      // Fan paw: the prints held in front of the tummy, the dart cup on that wrist.
      holdAt(fox, 'R', FAN_PAW, DOWN, new Vector3(0.6, -1, -0.2));

      // Throwing paw.
      const k = trip.k;
      let holding = false;
      let speared = false;
      let flying = -1;
      let e = 0;
      const lerpPaw = (a: Vector3, b: Vector3, m: number) =>
        paw.lerpVectors(a, b, m * m * (3 - 2 * m));
      const aimAt = (i: number) => {
        fox.root.updateMatrixWorld(true);
        from.copy(paw);
        fox.body.localToWorld(from);
        pinWorld(i, target);
        aim.copy(target).sub(from).normalize();
        aim.y += 0.3;
        return aim.normalize();
      };
      if (trip.act === 'load') {
        holding = k > 0.32;
        speared = k > 0.8;
        if (k < 0.5) {
          // Across to the cup on the other wrist, and a dart pulled out of it.
          const dip = Math.sin(Math.min(1, k / 0.5) * Math.PI);
          cupTop.getWorldPosition(target);
          target.addScaledVector(UP, (1 - dip) * 5);
          fox.body.worldToLocal(target);
          holdAt(fox, 'L', target, DOWN, new Vector3(-0.4, -1, 0.3));
        } else {
          // Over the fan and down through the top edge of the front print.
          const m = (k - 0.5) / 0.5;
          const push = Math.sin(Math.min(1, m / 0.7) * Math.PI * 0.5);
          paw
            .copy(FAN_PAW)
            .add(tmp.set(-1.2, 11 - push * 4 + (m > 0.85 ? (m - 0.85) * 20 : 0), 1.8));
          holdAt(fox, 'L', paw, tmp.set(0.15, -1, 0.35).normalize(), new Vector3(-0.4, -1, 0.3));
        }
      } else if (trip.act === 'aim') {
        holding = true;
        speared = true;
        // Up by the ear to sight along it, then back for the wind-up.
        if (k < 0.55) lerpPaw(FAN_PAW.clone().add(tmp.set(-1.2, 13, 1.8)), AIM_PAW, k / 0.55);
        else lerpPaw(AIM_PAW, WIND_PAW, (k - 0.55) / 0.45);
        holdAt(fox, 'L', paw, aimAt(trip.i));
      } else if (trip.act === 'throw') {
        e = flightOf(k);
        holding = e <= 0;
        if (holding) {
          speared = true;
          lerpPaw(WIND_PAW, RELEASE_PAW, k / 0.15);
          holdAt(fox, 'L', paw, aimAt(trip.i));
        } else {
          flying = trip.i;
          lerpPaw(RELEASE_PAW, FOLLOW_PAW, Math.min(1, e * 1.6));
          holdAt(fox, 'L', paw, tmp.set(0.5, -0.6, 0.6).normalize());
        }
      } else {
        // Paws free: arms down to look the board over, then the finale's cheer.
        holdAt(fox, 'L', REST_PAW, DOWN);
      }
      held.group.visible = holding;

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

      // Spares in the cup run down as the darts go.
      const left = COUNT - pinned - (holding || flying >= 0 ? 1 : 0);
      spares.forEach((s, j) => (s.visible = j < left));

      // The darts: in the cork for pinned photos (quivering a moment), in the air for the thrown one.
      darts.forEach((d, i) => {
        if (i < pinned) {
          flyDart(i, 1);
          const s = t - (landedAt[i] ?? -10);
          if (s < 0.6) {
            q.setFromAxisAngle(tmp.set(0, 0, 1), Math.sin(s * 60) * 0.12 * (1 - s / 0.6));
            d.quaternion.multiply(q);
          }
        } else if (i === flying) flyDart(i, e);
        else d.visible = false;
      });

      // The prints: on the board, under the flying dart, speared on the held dart, or in the fan.
      prints.forEach((pr, i) => {
        const s = SLOTS[i] ?? SLOTS[0];
        pr.shadow.visible = i < pinned;
        pr.g.visible = true;
        if (i < pinned) {
          const slot = slots[i];
          if (!slot) return;
          slot.updateWorldMatrix(true, false);
          slot.matrixWorld.decompose(pr.g.position, pr.g.quaternion, unit);
          q.setFromAxisAngle(tmp.set(0, 0, 1), swing(t - (landedAt[i] ?? -10)));
          pr.g.quaternion.multiply(q);
          pr.g.scale.setScalar(1);
          return;
        }
        if (i === flying) {
          const d = darts[i];
          if (d)
            hang(
              pr.g,
              ride(d, from),
              Math.sin(t * 16 + i) * 0.16 + (-s.r * Math.PI) / 360,
              HELD_SCALE + (1 - HELD_SCALE) * e,
            );
          return;
        }
        if (i === trip.i && speared && !finale && trip.act !== 'admire') {
          hang(pr.g, ride(held.group, from), Math.sin(t * 5) * 0.05, HELD_SCALE);
          return;
        }
        // Waiting in the fan, the next one in front.
        const j = i - pinned - (speared || flying >= 0 ? 1 : 0);
        pr.g.visible = !finale && j >= 0 && j < FAN;
        if (!pr.g.visible) return;
        fox.gripR.getWorldPosition(from);
        from.add(tmp.set(-2 + j * 3, 12 + j * 1.2, 2 - j * 1.4));
        hang(pr.g, from, (j - 1) * 0.22, FAN_SCALE);
      });

      // Pip watches its paw, then sights the spot, follows the dart, then beams at the viewer.
      let look: { x: number; y: number } | null = null;
      if (trip.act === 'load') look = { x: PIP_X + 10, y: 120 };
      else if (trip.act === 'aim' || trip.act === 'throw') look = pinSpot(trip.i);
      else if (trip.act === 'admire' || beats.cheer < 0.2) look = { x: CX, y: BOARD.y + 30 };
      if (look) {
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.3, -(look.y - 96) / 110)),
          Math.max(-0.5, Math.min(0.5, (look.x - PIP_X) / 160 - 0.45)),
          trip.act === 'aim' ? 0.12 : 0,
        );
      } else fox.head.rotation.set(-0.06, -0.15, Math.sin(t * 6) * 0.08);
      const lastLand = landedAt[Math.max(0, pinned - 1)] ?? -10;
      const perk = finale ? 0.2 : t - lastLand < 0.35 ? 0.16 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;
      tails.forEach((tail, j) => (tail.rotation.x = 0.5 + Math.sin(t * 7 + j) * 0.12));

      // The bulbs: lit ones glow; the finale sends a wave along the string, then they pulse.
      bulbs.forEach((b, i) => {
        const on = i < lit;
        const wave = finale ? Math.max(0, 1 - Math.abs(beats.wave * 9 - i)) : 0;
        const pulse = finale && beats.wave >= 1 ? 0.25 + Math.sin(t * 5 + i * 1.3) * 0.25 : 0;
        b.mat.emissiveIntensity = on ? 1.1 + wave * 1.4 + pulse : 0;
        b.glowMat.opacity = on ? 0.42 + wave * 0.5 + pulse * 0.6 : 0;
        b.glow.scale.setScalar(1 + wave * 0.5);
      });
      warm.intensity = (lit / BULBS.length) * 900 * (finale ? 1.2 : 1);

      // Cork crumbs from the dart that just went in.
      const ca = t - crumbAt;
      crumbs.points.visible = ca < 0.6;
      if (crumbs.points.visible) {
        for (let i = 0; i < CRUMBS; i++) {
          const a = hash(i + 3) * Math.PI * 2;
          const r = 1 + ca * (12 + hash(i + 9) * 10);
          crumbs.set(
            i,
            crumbSpot.x + Math.cos(a) * r * 0.8,
            crumbSpot.y + Math.abs(Math.sin(a)) * r * 0.5 - ca * ca * 40,
            crumbSpot.z + 2 + hash(i + 5) * 4,
          );
        }
        crumbs.mat.opacity = 1 - ca / 0.6;
        crumbs.done();
      }

      sparks.points.visible = finale && beats.wave > 0.5;
      if (sparks.points.visible) {
        const age = finaleFor - 0.45;
        const c = onBoard(CX, BOARD.y + BOARD.h / 2, 8);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = 30 + Math.min(1, age * 1.5) * (14 + hash(i + 70) * 26);
          const rise = ((age * 0.4 + hash(i + 90)) % 1) * 10;
          sparks.set(i, c.x + Math.cos(a) * r * 1.3, c.y + Math.sin(a) * r * 0.75 + rise, c.z);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
