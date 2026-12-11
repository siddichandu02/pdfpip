/*
 * Split scene in 3D. Pip, in a paper chef's hat, stands at the end of a
 * wooden board and saws a loaf whose slices are stacks of the user's pages.
 * The knife works down through the current slice in step with real progress,
 * sawing along its blade, with crumbs flying out of the cut and a glint
 * running down the steel; each finished slice tips over into a leaning row,
 * and a little steam curls off the fresh loaf. The flat helper keeps pushing
 * the loaf up to the knife (its 3D twin follows it). Finale: the knife lifts,
 * twirls once in the paw, and Pip strikes a proud pose while the row sparkles.
 * The numbers live in breadPlan.ts.
 */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { mixPose, proud, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import { buildTool } from '../../../pip3d/tools';
import { buildChefHat, buildPoints, hash, pageTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BOARD_Y,
  BREAD_PIP,
  BREAD_SCALE as S,
  BREAD_TURN,
  CUT_X,
  LEAN_DEG,
  SLICE,
  breadFinale,
  breadPlan,
  knifeTip,
  loafX,
  restX,
} from './breadPlan';
import { crisp } from '../../../pip3d/look';

const CRUMBS = 26;
const STEAM = 7;
const LEAN = (LEAN_DEG * Math.PI) / 180;
/** Seconds per step of the slices' tipping spring. */
const SPRING_STEP = 1 / 120;
/** Pip's free paw rests on the board's near edge, in Pip's body space. */
const FREE_PAW = new Vector3(-9, 15, 12);
/** The knife held up after the cut: handle in the paw, blade pointing up and out. */
const UP_AIM = new Vector3(0.6, 1, 0.2);

/** The side of a slice: page edges, like the side of a ream of paper. */
function edgeTexture(track: Track, tint: Color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = `#${tint.clone().lerp(new Color('#fbf9ff'), 0.75).getHexString()}`;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = `#${tint.clone().lerp(new Color('#1b1033'), 0.2).getHexString()}`;
    for (let x = 3; x < 64; x += 6) g.fillRect(x, 0, 1, 64);
  }
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  return tex;
}

/**
 * One slice: a block of pages with a domed, baked crust on top. Its origin is
 * the bottom-left front-to-back edge, so it can tip over about it.
 */
function buildSlice(face: Material, side: Material, crust: Material, track: Track) {
  const slice = new Group();
  const body = new Mesh(track(new BoxGeometry(SLICE.w - 0.8, SLICE.h - 5, SLICE.d)), [
    side,
    side,
    side,
    side,
    face,
    face,
  ]);
  body.position.set(SLICE.w / 2, (SLICE.h - 5) / 2, 0);
  slice.add(body);
  const top = new Mesh(
    // The back half of a cylinder (theta from 90 to 270 degrees), laid along z: it domes upward.
    track(new CylinderGeometry(1, 1, SLICE.d + 0.4, 10, 1, false, Math.PI / 2, Math.PI)),
    crust,
  );
  top.rotation.x = Math.PI / 2;
  top.scale.set(SLICE.w / 2 - 0.2, 1, 5.5);
  top.position.set(SLICE.w / 2, SLICE.h - 5, 0);
  slice.add(top);
  return slice;
}

/** A wooden board with a rounded handle end and a darker groove round the edge. */
function buildBoard(track: Track) {
  const wood = track(
    new MeshStandardMaterial({ color: '#8a6450', roughness: 0.85, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#6b4a3a', roughness: 0.9, flatShading: true }),
  );
  const board = new Group();
  const slab = new Mesh(track(new BoxGeometry(146, 8, 46)), wood);
  slab.position.set(146 + 73, -(BOARD_Y + 4), 0);
  board.add(slab);
  const groove = new Mesh(track(new BoxGeometry(140, 0.6, 40)), dark);
  groove.position.set(146 + 73, -BOARD_Y + 0.1, 0);
  board.add(groove);
  const knob = new Mesh(track(new CylinderGeometry(3, 3, 8.2, 8)), dark);
  knob.position.set(286, -(BOARD_Y + 4), 16);
  board.add(knob);
  return board;
}

/** Builds the split scene's 3D cast (ctx.slices slices, 6 by default) and returns its per-frame update. */
export function breadPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const slices = Math.max(1, Math.round(ctx.slices ?? 6));
  ctx.scene.add(buildBoard(track));

  const crustColor = ctx.accent.clone().lerp(new Color('#5a2a1a'), 0.3);
  const crust = track(
    new MeshStandardMaterial({ color: crustColor, roughness: 0.7, flatShading: true }),
  );
  const face = track(
    new MeshStandardMaterial({
      map: pageTexture(ctx.thumbs[0], track, ctx.accent),
      roughness: 0.85,
    }),
  );
  const side = track(
    new MeshStandardMaterial({ map: edgeTexture(track, ctx.accent), roughness: 0.9 }),
  );
  const pieces = Array.from({ length: slices }, (_, i) => {
    const slice = buildSlice(face, side, crust, track);
    slice.name = `slice-${i}`;
    ctx.scene.add(slice);
    return { slice, x: loafX(i) + 120, lean: 0, fallV: 0 };
  });

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.armR.name = 'pip-shoulder-R';
  fox.gripR.name = 'pip-grip-R';
  fox.root.scale.setScalar(S);
  fox.root.position.copy(world(BREAD_PIP.x, BREAD_PIP.y, BREAD_PIP.z));
  fox.root.rotation.set(0.06, BREAD_TURN, 0);
  fox.body.rotation.x = 0.12;
  ctx.scene.add(fox.root);
  buildChefHat(fox, track);

  const knife = buildTool('knife', ctx.accent, track);
  knife.tip.name = 'knife-tip';
  fox.gripR.add(knife.group);
  // The knife is drawn a little longer than the fox's own, so it reaches through a whole slice.
  knife.group.scale.set(1.25, 1.35, 1.25);

  const crumbs = buildPoints(CRUMBS, 2.4, crustColor, track, false);
  ctx.scene.add(crumbs.points);
  const steam = buildPoints(STEAM, 9, new Color('#ffffff'), track, true);
  steam.mat.opacity = 0.22;
  ctx.scene.add(steam.points);
  const glint = buildPoints(1, 7, new Color('#ffffff'), track, true);
  ctx.scene.add(glint.points);
  const sparkles = buildPoints(10, 5, new Color('#fff4c9'), track, true);
  sparkles.points.visible = false;
  ctx.scene.add(sparkles.points);

  const target = new Vector3();
  const shoulder = new Vector3();
  const aim = new Vector3();
  const tipW = new Vector3();
  const spin = new Quaternion();
  const Y = new Vector3(0, 1, 0);
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let depth = 0;

  return {
    update(progress, t, dt) {
      const plan = breadPlan(progress, slices);
      const finale = plan.act === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      if (!finale) from = null;
      const beats = breadFinale(Math.max(0, finaleFor));
      fox.root.position.copy(world(BREAD_PIP.x, BREAD_PIP.y, BREAD_PIP.z));
      aliveness(fox, t, 0, 0);

      // Slices: the loaf slides in, then each cut slice tips into the leaning row.
      pieces.forEach((p, i) => {
        const isCut = i < plan.cut;
        const wantX = isCut ? restX(i, plan.cut) : loafX(i - plan.cut);
        p.x = follow(p.x, wantX, isCut ? 9 : 6, dt);
        // A falling slice speeds up as it tips, with a small bounce at the end.
        const wantLean = isCut ? LEAN : 0;
        // Small fixed steps, so a long frame (a busy tab) cannot make the spring overshoot wildly.
        const steps = Math.ceil(Math.min(dt, 0.25) / SPRING_STEP);
        for (let k = 0; k < steps; k++) {
          p.fallV += (wantLean - p.lean) * 160 * SPRING_STEP - p.fallV * 14 * SPRING_STEP;
          p.lean += p.fallV * SPRING_STEP;
        }
        p.slice.position.set(p.x, -BOARD_Y, 0);
        p.slice.rotation.z = p.lean;
      });

      // The knife: saw down through the current slice, then lift and twirl.
      depth = follow(depth, plan.depth, 10, dt);
      if (!finale || beats.lift < 1 || beats.proud > 0) knife.group.quaternion.identity();
      fox.root.updateMatrixWorld(true);
      if (!finale || beats.lift < 1) {
        const tip = knifeTip(finale ? 0 : depth, finale ? 0 : t);
        world(tip.x, tip.y - (finale ? beats.lift * 26 : 0), tip.z, target);
        fox.armR.getWorldPosition(shoulder);
        // The blade points from a little above the shoulder down to the cut, like the flat knife.
        aim.subVectors(target, shoulder.add(new Vector3(-4, 10, 0))).normalize();
        reachWithTip(fox, 'R', knife, target, aim);
      } else if (beats.proud === 0) {
        holdAt(fox, 'R', new Vector3(14, 22, 8), UP_AIM);
        // One spin of the knife about its own length.
        knife.group.quaternion.copy(spin.setFromAxisAngle(Y, beats.twirl * Math.PI * 2));
      } else {
        if (!from) from = snapshot(fox);
        proud(fox, 'R');
        fox.gripR.quaternion.identity();
        fox.gripL.quaternion.identity();
        mixPose(fox, from, snapshot(fox), beats.proud);
        fox.root.position.y = -BREAD_PIP.y + Math.sin(Math.min(1, beats.proud * 1.4) * Math.PI) * 6;
      }
      // The free paw rests on the board's edge while sawing.
      if (!finale || beats.proud === 0) holdAt(fox, 'L', FREE_PAW, new Vector3(0.3, -0.2, 1));

      // Pip watches the knife, ears pricked; a nod with each stroke.
      const stroke = Math.sin(t * Math.PI * 2 * 2.4);
      fox.head.rotation.set(finale ? -0.1 : 0.32 + stroke * 0.03, finale ? 0.1 : 0.25, 0);
      fox.body.rotation.x = finale ? 0.04 : 0.12 + stroke * 0.015;

      // Crumbs burst from the cut while sawing, then fall.
      knife.tip.getWorldPosition(tipW);
      const sawing = !finale && plan.left > 0;
      crumbs.points.visible = sawing;
      for (let i = 0; i < CRUMBS; i++) {
        const life = 0.7 + hash(i) * 0.4;
        const k = ((t + hash(i + 50) * life) % life) / life;
        const dir = hash(i + 100) < 0.5 ? -1 : 1;
        crumbs.set(
          i,
          CUT_X + dir * (2 + k * (8 + hash(i + 7) * 14)),
          -(BOARD_Y - SLICE.h + 2) + k * (16 * (0.6 + hash(i + 9))) - k * k * 40,
          2 + (hash(i + 11) - 0.5) * 26,
        );
      }
      crumbs.done();

      // A little steam off the loaf (it is fresh out of the oven).
      const loafMid = loafX(Math.max(0, plan.left - 1) / 2);
      steam.points.visible = plan.left > 0;
      for (let i = 0; i < STEAM; i++) {
        const k = (t * 0.35 + i / STEAM) % 1;
        steam.set(
          i,
          loafMid + Math.sin(t * 1.4 + i * 1.7) * 6 + (hash(i) - 0.5) * plan.left * SLICE.w * 0.7,
          -(BOARD_Y - SLICE.h - 4) + k * 30,
          -4 + hash(i + 3) * 6,
        );
      }
      steam.mat.opacity = 0.2;
      steam.done();

      // A glint that runs down the blade every stroke.
      glint.points.visible = !finale;
      const g = (t * 1.2) % 1;
      fox.gripR.getWorldPosition(shoulder);
      glint.set(
        0,
        shoulder.x + (tipW.x - shoulder.x) * g,
        shoulder.y + (tipW.y - shoulder.y) * g,
        tipW.z + 2,
      );
      glint.mat.opacity = Math.sin(g * Math.PI);
      glint.done();

      // Finale: sparkles twinkle over the row of slices.
      sparkles.points.visible = finale && plan.cut > 0;
      if (sparkles.points.visible) {
        for (let i = 0; i < 10; i++) {
          const k = (finaleFor * 0.8 + hash(i + 20)) % 1;
          sparkles.set(
            i,
            restX(0, plan.cut) - 6 + hash(i + 30) * (plan.cut * 6 + 20),
            -(BOARD_Y - SLICE.h - 6) + k * 18,
            8 + hash(i + 40) * 10,
          );
        }
        sparkles.mat.opacity = 0.9;
        sparkles.done();
      }
    },
  };
}
