/*
 * Rotate scene in 3D. Pip, in a paper chef's hat, stands by a counter with a
 * little paper pizza oven and spins the user's pages like pizza dough. The
 * free paw holds the next page crumpled into a ball and hands it up; on the
 * raised paw it spreads out flat and spins on a cushion of floury air, its
 * edges flopping like dough. Every so often Pip tosses it up for a somersault
 * and catches it. Each time real progress turns a page, it flies onto the
 * wooden peel leaning on the oven, turned on its side. Flour puffs off the
 * paw and flies off the spinning edge, the oven glows and breathes embers.
 * Finale: Pip waves its paw at the peel with a hop, a flour poof bursts, the oven flares and the
 * peel sparkles. The numbers live in pizzaPlan.ts.
 */
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferAttribute,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { mixPose, proud, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt } from '../../../pip3d/reach';
import { buildChefHat, buildPoints, hash, pageTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  COUNTER_Y,
  FLIGHT,
  HANDOFF,
  PAGE_3D,
  PAW_3D,
  PEEL,
  PIZZA_PIP,
  PIZZA_SCALE as S,
  PIZZA_TURN,
  SPIN_3D,
  TOSS,
  handoff,
  peelSlot,
  pizzaFinale,
  pizzaPlan,
  spinAngle,
  tossAt,
} from './pizzaPlan';

const VORTEX = 36;
const FLUNG = 24;
const EMBERS = 12;
const POOF = 30;
/** Grid of the page's dough-like surface. */
const SEG = { x: 10, y: 12 };
/** Oven: middle of its dome on the counter, and its radius. */
const OVEN = { x: 280, z: -40, r: 32 };
/** Pages on the peel are drawn this much smaller than the spinning one. */
const PEEL_PAGE = 0.72;
/** The free paw's resting place, holding the next crumpled page in front of the tummy (body space). */
const BALL_HOME = new Vector3(-7, 17, 9);
/** Where both paws meet to hand the next page over (body space), and how far apart they stay. */
const MEET = new Vector3(0, 27, 10);
const MEET_GAP = 2.5;
const UP = new Vector3(0, 1, 0);
const OUT = new Vector3(0, 0, 1);

/** A counter with a pale stone top and a wooden front, running off the right edge. */
function buildCounter(track: Track) {
  const counter = new Group();
  const stone = track(
    new MeshStandardMaterial({ color: '#e9e4f4', roughness: 0.55, flatShading: true }),
  );
  const wood = track(
    new MeshStandardMaterial({ color: '#7a5644', roughness: 0.85, flatShading: true }),
  );
  const top = new Mesh(track(new BoxGeometry(150, 6, 70)), stone);
  top.position.set(196 + 75, -(COUNTER_Y + 3), -22);
  counter.add(top);
  const front = new Mesh(track(new BoxGeometry(146, 40, 64)), wood);
  front.position.set(198 + 73, -(COUNTER_Y + 26), -24);
  counter.add(front);
  // A rolling pin at the back of the counter.
  const pin = new Mesh(track(new CylinderGeometry(2.6, 2.6, 30, 8)), wood);
  pin.rotation.z = Math.PI / 2;
  pin.rotation.y = 0.25;
  pin.position.set(222, -(COUNTER_Y - 2.6), -34);
  counter.add(pin);
  return counter;
}

/** A small folded-paper pizza oven: a faceted brick dome, a dark mouth with a glow inside, a chimney. */
function buildOven(track: Track, glowColor: Color) {
  const oven = new Group();
  oven.name = 'pizza-oven';
  const brick = track(
    new MeshStandardMaterial({ color: '#c96a52', roughness: 0.8, flatShading: true }),
  );
  const soot = track(
    new MeshStandardMaterial({ color: '#2a1a2e', roughness: 1, flatShading: true }),
  );
  const dome = new Mesh(
    track(new SphereGeometry(OVEN.r, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2)),
    brick,
  );
  oven.add(dome);
  const mouth = new Mesh(track(new CircleGeometry(13, 10, 0, Math.PI)), soot);
  mouth.position.set(0, 0.2, OVEN.r - 4);
  mouth.rotation.x = -0.12;
  oven.add(mouth);
  const glow = new Mesh(
    track(new CircleGeometry(10, 10, 0, Math.PI)),
    track(
      new MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  glow.position.set(0, 0.4, OVEN.r - 3.4);
  glow.rotation.x = -0.12;
  oven.add(glow);
  const chimney = new Mesh(track(new CylinderGeometry(4, 4.6, 16, 6)), brick);
  chimney.position.set(-8, OVEN.r - 2, -6);
  oven.add(chimney);
  oven.position.set(OVEN.x, -COUNTER_Y, OVEN.z);
  return { oven, glow: glow.material as MeshBasicMaterial };
}

/** A wooden pizza peel leaning back on the oven: round paddle, long handle. Pages rest in `bed`. */
function buildPeel(track: Track) {
  const wood = track(
    new MeshStandardMaterial({ color: '#b08559', roughness: 0.8, flatShading: true }),
  );
  const peel = new Group();
  peel.name = 'peel';
  const paddle = new Mesh(track(new CylinderGeometry(PEEL.r, PEEL.r, 1.6, 14)), wood);
  paddle.rotation.x = Math.PI / 2;
  peel.add(paddle);
  const handle = new Mesh(track(new BoxGeometry(4, 34, 1.6)), wood);
  handle.position.set(0, PEEL.r + 15, 0);
  peel.add(handle);
  const bed = new Group();
  peel.add(bed);
  peel.position.copy(world(PEEL.x, PEEL.y, PEEL.z));
  peel.rotation.x = -PEEL.lean;
  return { peel, bed };
}

/** One page: the user's page on the front, plain paper behind, on a bendable grid. */
function buildPage(ctx: PilotContext, front: MeshStandardMaterial, back: MeshStandardMaterial) {
  const geo = ctx.track(new PlaneGeometry(PAGE_3D.w, PAGE_3D.h, SEG.x, SEG.y));
  const page = new Group();
  page.add(new Mesh(geo, front), new Mesh(geo, back));
  const pos = geo.attributes.position as BufferAttribute;
  return { page, pos, rest: Float32Array.from(pos.array as Float32Array) };
}

/**
 * Bends a page's grid like dough: `crumple` (1 = a scrunched ball) folds it in
 * at random, `flop` lets the edges droop and ripple as it spins (t drives the
 * ripple, `spin` keeps the droop facing the same way while the page turns).
 */
function bendPage(
  pos: BufferAttribute,
  rest: Float32Array,
  crumple: number,
  flop: number,
  t: number,
  spin: number,
) {
  const R = Math.hypot(PAGE_3D.w, PAGE_3D.h) / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = rest[i * 3] ?? 0;
    const y = rest[i * 3 + 1] ?? 0;
    const r = Math.hypot(x, y) / R;
    const a = Math.atan2(y, x) + spin;
    const droop =
      -flop * r * r * (5 + 3 * Math.cos(2 * a)) + flop * 1.6 * r * Math.sin(3 * a - t * 7);
    const pinch = 1 - crumple * 0.55;
    const scrunch = (hash(i) - 0.5) * 16 * crumple;
    pos.setXYZ(i, x * pinch, y * pinch, droop + scrunch);
  }
  pos.needsUpdate = true;
}

/** Builds the rotate scene's 3D cast (ctx.slices pages, 5 by default) and returns its per-frame update. */
export function pizzaPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const count = Math.max(1, Math.round(ctx.slices ?? 5));
  const warm = new Color('#ff9a3c');
  ctx.scene.add(buildCounter(track));
  const { oven, glow } = buildOven(track, warm);
  ctx.scene.add(oven);
  const ovenLight = new PointLight(warm, 0, 120, 1.6);
  ovenLight.position.set(OVEN.x, -(COUNTER_Y - 10), OVEN.z + OVEN.r + 8);
  ctx.scene.add(ovenLight);
  const { peel, bed } = buildPeel(track);
  ctx.scene.add(peel);

  const tex = pageTexture(ctx.thumbs[0], track, ctx.accent);
  const front = track(new MeshStandardMaterial({ map: tex, roughness: 0.85, side: FrontSide }));
  const back = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(new Color('#fbf9ff'), 0.82),
      roughness: 0.9,
      side: BackSide,
    }),
  );
  const pages = Array.from({ length: count }, (_, i) => {
    const p = buildPage(ctx, front, back);
    p.page.name = `dough-page-${i}`;
    p.page.visible = false;
    ctx.scene.add(p.page);
    return { ...p, landedAt: -1, from: new Vector3(), fromQ: new Quaternion(), onPeel: false };
  });

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.armR.name = 'pip-shoulder-R';
  fox.gripR.name = 'pip-grip-R';
  fox.root.scale.setScalar(S);
  fox.root.position.copy(world(PIZZA_PIP.x, PIZZA_PIP.y, PIZZA_PIP.z));
  fox.root.rotation.set(0.04, PIZZA_TURN, 0);
  ctx.scene.add(fox.root);
  buildChefHat(fox, track);

  const ball = new Mesh(
    track(new IcosahedronGeometry(3.2, 0)),
    track(
      new MeshStandardMaterial({
        color: ctx.accent.clone().lerp(new Color('#fbf9ff'), 0.7),
        roughness: 0.9,
        flatShading: true,
      }),
    ),
  );
  ball.name = 'dough-ball';
  ball.position.y = -1;
  fox.gripL.add(ball);

  // Swirl lines round the spinning page, in its own plane.
  const swirl = new Group();
  const swirlMat = track(
    new MeshBasicMaterial({
      color: ctx.accent,
      transparent: true,
      opacity: 0.55,
      // Plain blending: added light would vanish on the light theme.
      blending: NormalBlending,
      depthWrite: false,
    }),
  );
  [0, 1, 2].forEach((k) => {
    const arc = new Mesh(track(new TorusGeometry(32, 0.5, 3, 18, 1.0)), swirlMat);
    arc.rotation.z = (k * Math.PI * 2) / 3;
    swirl.add(arc);
  });
  ctx.scene.add(swirl);

  const white = new Color('#ffffff');
  const vortex = buildPoints(VORTEX, 2.6, white, track, false);
  vortex.mat.opacity = 0.85;
  ctx.scene.add(vortex.points);
  const flung = buildPoints(FLUNG, 2.2, white, track, false);
  ctx.scene.add(flung.points);
  const embers = buildPoints(EMBERS, 4, warm, track, true);
  embers.mat.blending = NormalBlending;
  ctx.scene.add(embers.points);
  const poof = buildPoints(POOF, 7, white, track, true);
  poof.mat.blending = NormalBlending;
  poof.points.visible = false;
  ctx.scene.add(poof.points);
  const sparkles = buildPoints(10, 5, new Color('#fff4c9'), track, true);
  sparkles.points.visible = false;
  ctx.scene.add(sparkles.points);

  const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -PAGE_3D.tilt);
  const spinQ = new Quaternion();
  const flipQ = new Quaternion();
  const peelQ = new Quaternion();
  const centre = new Vector3();
  const pawW = new Vector3();
  const local = new Vector3();
  const tmp = new Vector3();
  const normal = new Vector3();
  let current = -2;
  let currentSince = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;

  return {
    update(progress, t, dt) {
      const plan = pizzaPlan(progress, count);
      const finale = plan.act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      if (!finale) from = null;
      if (plan.current !== current && !finale) {
        current = plan.current;
        currentSince = 0;
      } else currentSince += dt;
      const s = currentSince;
      const hand = handoff(s);
      const toss = tossAt(s);
      const beats = pizzaFinale(Math.max(0, finaleFor));

      fox.root.position.copy(world(PIZZA_PIP.x, PIZZA_PIP.y - beats.hop * 7, PIZZA_PIP.z));
      aliveness(fox, t, 0, 0);
      fox.root.updateMatrixWorld(true);

      if (!finale || beats.swap < 1) {
        // Raised paw: under the page, circling a little to keep it spinning;
        // it pushes up as a toss starts. To take the next page it comes down
        // to meet the free paw in front of the chest.
        const lift = toss.tossing ? Math.sin(toss.flip * Math.PI) * 4 : 0;
        world(
          PAW_3D.x + Math.cos(t * 9) * 1.2,
          PAW_3D.y - lift + Math.sin(t * 9) * 0.6,
          PAW_3D.z,
          local,
        );
        fox.body.worldToLocal(local);
        local.lerp(tmp.set(MEET.x + MEET_GAP, MEET.y, MEET.z), hand.reach);
        holdAt(fox, 'R', local, UP);
        // Free paw: holds the next crumpled page by the tummy and lifts it to the other paw.
        local.copy(BALL_HOME).lerp(tmp.set(MEET.x - MEET_GAP, MEET.y, MEET.z), hand.reach);
        holdAt(fox, 'L', local, OUT);
      }
      // Where the spinning page is: on its cushion of air, bobbing, thrown up on a toss.
      const bob = Math.sin(t * 5.2) * 1.6;
      world(SPIN_3D.x, SPIN_3D.y + bob - toss.lift * TOSS.height, SPIN_3D.z, centre);
      // While it is still being spread out it rides on the raised paw, a little
      // in front of it, so it never passes through Pip's face on the way up.
      fox.gripR.getWorldPosition(tmp);
      tmp.y += 8;
      tmp.z += 8;
      centre.lerp(tmp, 1 - hand.form);
      ball.visible = !finale && (hand.ball || (s > HANDOFF.home && current < count - 1));
      ball.rotation.set(t * 0.7, t * 1.1, 0);

      if (finale) {
        if (!from) from = snapshot(fox);
        proud(fox, 'R');
        fox.elbowR.rotation.x += Math.sin(t * 10) * 0.3;
        mixPose(fox, from, snapshot(fox), beats.swap);
      }

      // Pip watches the page; a happy head tilt in the finale.
      fox.head.rotation.set(
        finale ? -0.12 : -0.38 + toss.lift * -0.12,
        finale ? 0 : 0.12,
        finale ? Math.sin(t * 6) * 0.1 : 0,
      );
      fox.earL.rotation.z = 0.32 + (toss.tossing ? 0.2 : 0);
      fox.earR.rotation.z = -0.32 - (toss.tossing ? 0.2 : 0);

      // Pages: the current one spins, landed ones fly to the peel and rest there.
      const angle = spinAngle(t);
      pages.forEach((p, i) => {
        if (i > plan.landed || (i === plan.landed && finale)) {
          p.page.visible = false;
          return;
        }
        p.page.visible = true;
        if (i === current && !finale && i === plan.landed) {
          // The current page.
          spinQ.setFromAxisAngle(OUT, -angle);
          flipQ.setFromAxisAngle(new Vector3(1, 0, 0), toss.flip * Math.PI * 2);
          p.page.quaternion.copy(tilt).multiply(flipQ).multiply(spinQ);
          p.page.position.copy(centre);
          p.page.scale.setScalar(0.3 + 0.7 * hand.form);
          p.page.visible = hand.form > 0;
          bendPage(p.pos, p.rest, 1 - hand.form, hand.form * (toss.tossing ? 0.6 : 1), t, angle);
          return;
        }
        // Landed: fly from where it was let go to its place on the peel.
        if (p.landedAt < 0) {
          p.landedAt = t;
          p.from.copy(p.page.getWorldPosition(tmp));
          p.fromQ.copy(p.page.quaternion);
        }
        const k = Math.min(1, (t - p.landedAt) / FLIGHT);
        const e = k * k * (3 - 2 * k);
        const slot = peelSlot(i);
        bed.updateMatrixWorld(true);
        const to = bed.localToWorld(tmp.set(slot.x, slot.y, slot.z));
        p.page.position.lerpVectors(p.from, to, e);
        p.page.position.y += Math.sin(k * Math.PI) * 22;
        peel.getWorldQuaternion(peelQ).multiply(spinQ.setFromAxisAngle(OUT, slot.turn));
        p.page.quaternion.slerpQuaternions(p.fromQ, peelQ, e);
        // A little smaller on the peel, so the paddle's rim shows round the stack.
        p.page.scale.setScalar(1 - e * (1 - PEEL_PAGE));
        if (!p.onPeel || k < 1) bendPage(p.pos, p.rest, 0, (1 - e) * 0.8, t, 0);
        p.onPeel = k >= 1;
      });

      // Swirl lines round the page while it spins.
      const spinning = !finale && hand.form > 0.6 && !toss.tossing;
      swirl.visible = spinning;
      swirl.position.copy(centre);
      swirl.quaternion.copy(tilt).multiply(spinQ.setFromAxisAngle(OUT, -angle * 1.6));
      swirlMat.opacity = 0.35 + Math.sin(t * 4) * 0.15;

      // Flour: a little vortex from the paw up to the page, and specks flung off the spinning edge.
      fox.gripR.getWorldPosition(pawW);
      vortex.points.visible = !finale;
      for (let i = 0; i < VORTEX; i++) {
        const k = (t * 0.9 + hash(i)) % 1;
        const a = t * 8 + i * 2.4;
        const r = 2 + k * 9;
        vortex.set(
          i,
          pawW.x + (centre.x - pawW.x) * k + Math.cos(a) * r,
          pawW.y + 3 + (centre.y - pawW.y - 3) * k + Math.sin(a) * r * 0.3,
          pawW.z + (centre.z - pawW.z) * k + Math.sin(a) * r,
        );
      }
      vortex.done();
      normal.set(0, 0, 1).applyQuaternion(tilt);
      flung.points.visible = spinning;
      for (let i = 0; i < FLUNG; i++) {
        const life = 0.9 + hash(i + 3) * 0.5;
        const k = ((t + hash(i + 60) * life) % life) / life;
        const a = hash(i + 9) * Math.PI * 2 - angle;
        const r = 22 + k * 26;
        // Out along the page's plane (squashed by its tilt), then falling.
        flung.set(
          i,
          centre.x + Math.cos(a) * r,
          centre.y + Math.sin(a) * r * Math.cos(PAGE_3D.tilt) - k * k * 30,
          centre.z + Math.sin(a) * r * Math.sin(PAGE_3D.tilt) * 0.6,
        );
      }
      flung.mat.opacity = 0.8;
      flung.done();

      // The oven: a flickering glow and embers rising from the chimney; it flares in the finale.
      const flicker = 0.75 + Math.sin(t * 11) * 0.12 + Math.sin(t * 23.7) * 0.08;
      const flare = finale ? Math.max(0, 1 - beats.poof) * 1.2 : 0;
      glow.opacity = Math.min(1, flicker + flare * 0.3);
      ovenLight.intensity = (flicker + flare) * 1400;
      for (let i = 0; i < EMBERS; i++) {
        const k = (t * 0.45 + hash(i + 80)) % 1;
        embers.set(
          i,
          OVEN.x - 8 + Math.sin(t * 2 + i) * 3 + k * 6,
          -(COUNTER_Y - OVEN.r - 14) + k * 34,
          OVEN.z - 6 + (hash(i + 90) - 0.5) * 6,
        );
      }
      embers.mat.opacity = 0.9 - 0.3 * Math.sin(t * 3);
      embers.done();

      // Finale: a flour poof where the last page spun, and sparkles over the peel.
      poof.points.visible = finale && beats.poof < 1;
      if (poof.points.visible) {
        world(SPIN_3D.x, SPIN_3D.y, SPIN_3D.z, tmp);
        for (let i = 0; i < POOF; i++) {
          const a = hash(i + 120) * Math.PI * 2;
          const b = hash(i + 140) * Math.PI - Math.PI / 2;
          const r = 6 + beats.poof * (24 + hash(i + 160) * 18);
          poof.set(
            i,
            tmp.x + Math.cos(a) * Math.cos(b) * r,
            tmp.y + Math.sin(b) * r - beats.poof * beats.poof * 10,
            tmp.z + Math.sin(a) * Math.cos(b) * r * 0.5,
          );
        }
        poof.mat.opacity = 0.7 * (1 - beats.poof);
        poof.done();
      }
      sparkles.points.visible = finale;
      if (finale) {
        for (let i = 0; i < 10; i++) {
          const k = (finaleFor * 0.8 + hash(i + 20)) % 1;
          sparkles.set(
            i,
            PEEL.x - 26 + hash(i + 30) * 52,
            -(PEEL.y - PEEL.r - 4) + k * 18,
            PEEL.z + 10 + hash(i + 40) * 8,
          );
        }
        sparkles.mat.opacity = 0.9;
        sparkles.done();
      }
      // Keep the swirl and page from flickering when frames stall.
      swirl.scale.setScalar(follow(swirl.scale.x || 1, 1, 8, dt));
    },
  };
}
