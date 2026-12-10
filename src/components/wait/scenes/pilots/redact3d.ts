/*
 * Redact scene in 3D. Pip holds a long felt marker and draws a black bar over
 * each line it hides, shuffling along the easel in step with the real
 * progress, the cap held in its other paw; after the last line it clicks the
 * cap back on and strikes a proud pose. The numbers live in redactPlan.ts and
 * markerPath.ts (shared with the flat scene).
 */
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { buildFox } from '../../../pip3d/fox';
import { mixPose, proud, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reach, reachWithTip } from '../../../pip3d/reach';
import { buildTool, type Tool } from '../../../pip3d/tools';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import { HOME_X, REDACT_SCALE as S, REDACT_Z, redactPlan } from './redactPlan';

const DOWN = new Vector3(0, -1, 0);
const UP_AIM = new Vector3(0.8, 1, 0.15);
/** Seconds the finale's swing into the proud pose takes. */
const PROUD_TIME = 0.5;

/**
 * A long felt marker: the fox's marker stretched, held near its back end so
 * the felt reaches the paper from where Pip stands, like the flat scene's.
 */
function longMarker(ctx: PilotContext): Tool {
  const inner = buildTool('marker', ctx.accent, ctx.track);
  inner.group.scale.set(1.5, 1.5, 1.5);
  inner.group.position.y = -8;
  const group = new Group();
  group.add(inner.group);
  const tip = new Group();
  tip.position.y = -8 + inner.tip.position.y * 1.5;
  group.add(tip);
  return { group, tip };
}

/**
 * Redact pilot: a 3D Pip holds a long marker in its right paw and draws the
 * black bar over each line in step with the real progress (the flat scene's
 * ink grows under the felt), shuffling along the easel as it goes. The left
 * paw holds the cap; once the lines are done it carries it over and clicks it
 * on, and Pip ends in a proud pose with the marker held up.
 */
export function redactPilot(ctx: PilotContext): Pilot {
  const fox = buildFox(ctx.pip, ctx.track);
  fox.root.name = 'pip';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.1, 0.35, 0);
  ctx.scene.add(fox.root);

  const marker = longMarker(ctx);
  marker.tip.name = 'marker-tip';
  fox.gripR.add(marker.group);

  const capMat = ctx.track(
    new MeshStandardMaterial({ color: ctx.accent, flatShading: true, roughness: 0.6 }),
  );
  const cap = new Group();
  const capBody = new Mesh(ctx.track(new CylinderGeometry(3.6, 3.4, 9, 6)), capMat);
  capBody.position.y = 3.5;
  cap.add(capBody);
  cap.name = 'marker-cap';
  cap.scale.setScalar(S);
  ctx.scene.add(cap);

  let x = HOME_X;
  let walked = 0;
  let finaleFor = 0;
  let from: ArmPose | null = null;
  const target = new Vector3();
  const shoulder = new Vector3();
  const aim = new Vector3();
  const tipWorld = new Vector3();
  const pawL = new Vector3();
  const turn = new Quaternion();

  return {
    update(progress, t, dt) {
      const plan = redactPlan(progress);

      // Shuffle along the floor toward where the arm can reach.
      const before = x;
      // Never so far behind that the felt is out of reach.
      x = follow(x, plan.standX, 12, dt);
      x = Math.min(plan.standX + 6, Math.max(plan.standX - 6, x));
      const speed = dt > 0 ? Math.abs(x - before) / dt : 0;
      walked += Math.abs(x - before);
      fox.root.position.copy(world(x, plan.floorY, REDACT_Z));
      aliveness(fox, t, walked, speed);

      if (plan.hold === 'proud') {
        if (!from) {
          from = snapshot(fox);
          finaleFor = 0;
        }
        finaleFor += dt;
        proud(fox, 'R');
        fox.gripR.quaternion.identity();
        fox.gripL.quaternion.identity();
        const to = snapshot(fox);
        mixPose(fox, from, to, finaleFor / PROUD_TIME);
        // A little hop of pride, ears up.
        const k = Math.min(1, finaleFor / 0.45);
        fox.root.position.y += Math.sin(k * Math.PI) * 7;
        fox.earL.rotation.z = 0.32 + Math.sin(t * 14) * 0.08 * (1 - k);
        fox.earR.rotation.z = -0.32 - Math.sin(t * 14) * 0.08 * (1 - k);
        fox.head.rotation.set(-0.12, 0.1, 0);
      } else {
        from = null;
        fox.earL.rotation.z = 0.32;
        fox.earR.rotation.z = -0.32;
        if (plan.hold === 'draw') {
          // The felt on the line (lifted off it between lines), the marker
          // pointing from the shoulder to it, so the paw stays in reach.
          world(plan.tip.x, plan.tip.y, plan.inking ? 0.8 : 6, target);
          fox.root.updateMatrixWorld(true);
          fox.armR.getWorldPosition(shoulder);
          aim.subVectors(target, shoulder).normalize();
          reachWithTip(fox, 'R', marker, target, aim);
          // Pip watches the felt.
          const dx = plan.tip.x - x;
          fox.head.rotation.set(
            Math.max(-0.3, Math.min(0.3, (plan.tip.y - 70) / 180)),
            Math.max(-0.2, Math.min(0.5, dx / 160)),
            0,
          );
        } else {
          holdAt(fox, 'R', new Vector3(17, 7, 5), UP_AIM);
          fox.head.rotation.set(-0.05, 0.25, 0);
        }
      }

      // The left paw holds the cap, then takes it over to the felt.
      fox.root.updateMatrixWorld(true);
      marker.tip.getWorldPosition(tipWorld);
      if (plan.hold !== 'proud') {
        const restPaw = new Vector3(-9, 13, 7);
        if (plan.capReach > 0) {
          const onTip = fox.body.worldToLocal(tipWorld.clone());
          restPaw.lerp(onTip, plan.capReach);
        }
        reach(fox, 'L', restPaw);
        fox.gripL.quaternion.identity();
        fox.root.updateMatrixWorld(true);
      }
      fox.gripL.getWorldPosition(pawL);
      marker.group.getWorldQuaternion(turn);
      if (plan.cap >= 1) {
        // On the marker: the cap rides on the felt end.
        cap.position.copy(tipWorld);
        cap.quaternion.copy(turn);
      } else {
        cap.position.lerpVectors(pawL, tipWorld, plan.cap);
        cap.quaternion.setFromUnitVectors(DOWN, DOWN).slerp(turn, plan.cap);
      }
    },
  };
}
