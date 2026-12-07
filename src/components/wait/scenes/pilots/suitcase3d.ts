/*
 * Compress scene in 3D. An overstuffed suitcase stands on the floor with its
 * lid gaping and clothes bulging out of the gap (a striped shirt, a scarf, a
 * sock dangling over the front). Pip sits on the lid with its legs over the
 * front edge, bouncing to squash it down, and tugs the zip pull along by its
 * leather strap, scooting along the lid as the real progress goes on. The lid
 * is soft: behind the pull it is zipped shut, ahead of it the gap opens up in
 * a wedge like a real zip, and every landing presses it down for a moment and
 * puffs air out of the gap. The zip teeth mesh together behind the pull, the
 * clothes get pushed back in, the luggage tag (with the user's first page on
 * it) swings on every bounce. Finale: the lid slaps shut, the whole case
 * squashes and settles a little smaller, a round "smaller" sticker flies in
 * and slaps onto the front, Pip lets go of the strap, stands up on the lid
 * and cheers among sparkles. The numbers live in suitcasePlan.ts.
 */
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type BufferAttribute,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { reach } from '../../../pip3d/reach';
import { buildPoints, hash, pageTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  CASE,
  CASE_3D,
  CASE_SCALE as S,
  GAPE,
  LID_H,
  SIT_IN,
  ZIP,
  bounceAt,
  caseFinale,
  gapAlong,
  pullAt,
  safe,
  sitAt,
} from './suitcasePlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
/** Middle of the case, left to right and front to back. */
const MID_X = CASE.x + CASE.w / 2;
const MID_Z = CASE_3D.front - CASE_3D.depth / 2;
const BACK_Z = CASE_3D.front - CASE_3D.depth;
/** Where Pip sits, front to back: a little in from the lid's front edge. */
const SIT_Z = CASE_3D.front - SIT_IN;
/** Zip teeth on each side of the seam. */
const TEETH = 46;
/** Clothes bulging out of the gap, along the seam. */
const CLOTHES = 9;
const PUFFS = 22;
const SPARKS = 18;
/** Where the sticker ends up on the front, as in the flat scene. */
const STICKER = { x: MID_X, y: CASE.seam + 19, r: 10 };
/** How much smaller the case settles once it is zipped. */
const SETTLED = 0.96;
/** Pip's legs folded forward over the lid's edge while sitting (radians). */
const SIT_LEGS = -1.45;
/** The longest the strap can stretch, from the pull to where it is let go. */
const STRAP_MAX = 60;

/** Clothes colours: shirt, sock, scarf and a spare, each with a stripe. */
const FABRICS = [
  { fill: '#4cc9f0', stripe: '#fbf9ff' },
  { fill: '#ffc857', stripe: '#1b1633' },
  { fill: '#3ddc97', stripe: '#fbf9ff' },
  { fill: '#ff8fa8', stripe: '#fbf9ff' },
] as const;

/** A striped cloth texture. */
function fabric(track: Track, fill: string, stripe: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = fill;
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = stripe;
    g.globalAlpha = 0.75;
    for (let y = 2; y < 32; y += 8) g.fillRect(0, y, 32, 3);
  }
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** The round "smaller" sticker: white, a dashed mint ring and a down arrow. */
function stickerTexture(track: Track) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fbf9ff';
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3ddc97';
    g.lineWidth = 7;
    g.setLineDash([12, 9]);
    g.beginPath();
    g.arc(64, 64, 46, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#1b1633';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(64, 34);
    g.lineTo(64, 86);
    g.moveTo(42, 66);
    g.lineTo(64, 90);
    g.lineTo(86, 66);
    g.stroke();
  }
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** The case's hard shell: body, ribs, corner guards, wheels and the side handle. */
function buildBody(ctx: PilotContext, shell: MeshStandardMaterial) {
  const { track } = ctx;
  const body = new Group();
  const h = CASE.bottom - CASE.seam;
  const box = new Mesh(track(new BoxGeometry(CASE.w, h, CASE_3D.depth)), shell);
  box.position.set(MID_X, -(CASE.seam + h / 2), MID_Z);
  body.add(box);
  const darker = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(INK, 0.45),
      roughness: 0.6,
      flatShading: true,
    }),
  );
  // Two raised ribs down the front, as on the flat case.
  [CASE.x + 36, CASE.x + CASE.w - 36].forEach((x) => {
    const rib = new Mesh(track(new BoxGeometry(5, h - 10, 1.4)), darker);
    rib.position.set(x, -(CASE.seam + h / 2), CASE_3D.front + 0.5);
    body.add(rib);
  });
  // The zip tape along the body's top edge.
  const tape = new Mesh(track(new BoxGeometry(CASE.w - 6, 2.2, 0.8)), darker);
  tape.position.set(MID_X, -(CASE.seam + 1.2), CASE_3D.front + 0.3);
  body.add(tape);
  const metal = track(
    new MeshStandardMaterial({
      color: '#d9d4ea',
      roughness: 0.3,
      metalness: 0.7,
      flatShading: true,
    }),
  );
  // Corner guards on the bottom corners.
  [CASE.x + 2, CASE.x + CASE.w - 2].forEach((x) =>
    [CASE_3D.front - 2, BACK_Z + 2].forEach((z) => {
      const guard = new Mesh(track(new BoxGeometry(6, 6, 6)), metal);
      guard.position.set(x, -(CASE.bottom - 2), z);
      body.add(guard);
    }),
  );
  const rubber = track(new MeshStandardMaterial({ color: INK, roughness: 0.9, flatShading: true }));
  [CASE.x + 16, CASE.x + CASE.w - 16].forEach((x) =>
    [CASE_3D.front - 5, BACK_Z + 5].forEach((z) => {
      const wheel = new Mesh(track(new CylinderGeometry(3.4, 3.4, 3, 10)), rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, -(CASE.bottom + 1.5), z);
      body.add(wheel);
    }),
  );
  // A carry handle on the right end, which the luggage tag hangs from.
  const handle = new Mesh(track(new TorusGeometry(5, 1.1, 5, 10, Math.PI)), darker);
  handle.rotation.set(0, Math.PI / 2, -Math.PI / 2);
  handle.position.set(CASE.x + CASE.w + 0.5, -(CASE.seam + 9), MID_Z + 6);
  body.add(handle);
  return { body, metal, darker };
}

/**
 * The lid: a box with enough segments to bend. Each frame its vertices are
 * lifted by the gap at their place along the seam (more at the front, none
 * at the hinge at the back), and the top domes over the clothes.
 */
function buildLid(ctx: PilotContext, shell: MeshStandardMaterial) {
  const { track } = ctx;
  const geo = track(new BoxGeometry(CASE.w, LID_H, CASE_3D.depth, 26, 2, 5));
  const lid = new Mesh(geo, shell);
  lid.name = 'case-lid';
  lid.position.set(MID_X, -(CASE.seam - LID_H / 2), MID_Z);
  const pos = geo.attributes.position as BufferAttribute;
  const rest = Float32Array.from(pos.array as Float32Array);
  return {
    lid,
    /** Bends the lid for progress p, a landing `squash`, and how much the clothes push up (`dome`). */
    bend(p: number, squash: number, dome: number) {
      for (let i = 0; i < pos.count; i++) {
        const lx = rest[i * 3] ?? 0;
        const ly = rest[i * 3 + 1] ?? 0;
        const lz = rest[i * 3 + 2] ?? 0;
        const hinge = (lz + CASE_3D.depth / 2) / CASE_3D.depth;
        const across = Math.sin(Math.PI * (lx / CASE.w + 0.5));
        const lift = gapAlong(MID_X + lx, p, squash) * hinge;
        const top = ly > 0 ? dome * across * Math.sin(Math.PI * Math.min(1, hinge * 1.1)) : 0;
        pos.setY(i, ly + lift + top);
      }
      pos.needsUpdate = true;
    },
  };
}

/** Builds the compress scene's 3D cast and returns its per-frame update. */
export function suitcasePilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const shellColor = ctx.accent.clone().lerp(INK, 0.18);
  const shell = track(
    new MeshStandardMaterial({ color: shellColor, roughness: 0.5, flatShading: true }),
  );

  // Everything that squashes with the case sits in one group, scaled from the floor.
  const caseGroup = new Group();
  caseGroup.name = 'suitcase';
  ctx.scene.add(caseGroup);
  const { body, metal, darker } = buildBody(ctx, shell);
  caseGroup.add(body);
  const lid = buildLid(ctx, shell);
  caseGroup.add(lid.lid);

  // A handle on top of the lid, riding its dome.
  const topHandle = new Mesh(track(new TorusGeometry(9, 1.4, 5, 12, Math.PI)), darker);
  caseGroup.add(topHandle);

  // The floor under the case and its soft shadow.
  const floor = new Mesh(
    track(new BoxGeometry(CASE.w + 48, 4, 60)),
    track(new MeshStandardMaterial({ color: '#4b4466', roughness: 0.9, flatShading: true })),
  );
  floor.position.set(MID_X + 2, -(CASE.bottom + 7), MID_Z);
  ctx.scene.add(floor);

  // Clothes bulging out of the gap.
  const fabrics = FABRICS.map((f) =>
    track(new MeshStandardMaterial({ map: fabric(track, f.fill, f.stripe), roughness: 0.95 })),
  );
  const clothGeo = track(new IcosahedronGeometry(1, 1));
  const clothes = Array.from({ length: CLOTHES }, (_, i) => {
    const mesh = new Mesh(clothGeo, fabrics[i % fabrics.length]);
    mesh.name = `cloth-${i}`;
    const x = ZIP.from + 6 + (i * (ZIP.to - ZIP.from - 12)) / (CLOTHES - 1);
    caseGroup.add(mesh);
    return { mesh, x, wide: 7 + hash(i + 3) * 3 };
  });

  // A sock dangling out of the gap near the right end, tucked in once the pull passes.
  const sock = new Group();
  sock.name = 'sock';
  const sockMat = fabrics[1] ?? shell;
  const leg = new Mesh(track(new CylinderGeometry(2.4, 2.2, 12, 8)), sockMat);
  leg.position.y = -6;
  const toe = new Mesh(track(new IcosahedronGeometry(2.8, 1)), sockMat);
  toe.scale.set(1, 0.8, 1.5);
  toe.position.set(0, -12.5, 2.2);
  sock.add(leg, toe);
  const SOCK_X = ZIP.to - 18;
  caseGroup.add(sock);

  // Zip teeth: one row on the body, one on the lid's edge; they mesh behind the pull.
  const teeth = new InstancedMesh(track(new BoxGeometry(1.5, 1.8, 1)), metal, TEETH * 2);
  teeth.name = 'zip-teeth';
  caseGroup.add(teeth);
  const slot = new Object3D();

  // The zip pull: a metal slider with a leather strap Pip tugs on.
  const pull = new Group();
  pull.name = 'zip-pull';
  const slider = new Mesh(track(new BoxGeometry(6, 4.6, 2.6)), metal);
  const ring = new Mesh(track(new TorusGeometry(1.6, 0.5, 4, 8)), metal);
  ring.position.set(0, -1, 1.8);
  pull.add(slider, ring);
  caseGroup.add(pull);
  const strapGeo = track(new BoxGeometry(3.4, 1, 1));
  strapGeo.translate(0, 0, 0.5);
  const strap = new Mesh(
    strapGeo,
    track(new MeshStandardMaterial({ color: '#7a4a35', roughness: 0.7, flatShading: true })),
  );
  strap.name = 'zip-strap';
  ctx.scene.add(strap);
  const strapEnd = new Object3D();
  strapEnd.name = 'strap-end';
  ctx.scene.add(strapEnd);

  // The luggage tag with the user's first page, hanging from the side handle.
  const tag = new Group();
  tag.name = 'luggage-tag';
  tag.position.set(CASE.x + CASE.w + 1.5, -(CASE.seam + 6), MID_Z + 6);
  const cord = new Mesh(track(new CylinderGeometry(0.3, 0.3, 8, 4)), darker);
  cord.position.y = -4;
  const card = new Mesh(
    track(new BoxGeometry(13, 18, 0.8)),
    track(new MeshStandardMaterial({ color: '#ffc857', roughness: 0.8, flatShading: true })),
  );
  card.position.set(3, -16, 0);
  const page = new Mesh(
    track(new PlaneGeometry(9, 12)),
    track(
      new MeshStandardMaterial({
        map: pageTexture(ctx.thumbs[0], track, ctx.accent),
        roughness: 0.85,
      }),
    ),
  );
  page.name = 'tag-page';
  page.position.set(3, -16.5, 0.5);
  tag.add(cord, card, page);
  tag.rotation.y = 0.35;
  caseGroup.add(tag);

  // The sticker, flying in for the finale.
  const sticker = new Group();
  sticker.name = 'sticker';
  const face = new Mesh(
    track(new CircleGeometry(STICKER.r, 24)),
    track(
      new MeshStandardMaterial({ map: stickerTexture(track), roughness: 0.6, side: DoubleSide }),
    ),
  );
  face.position.z = 0.35;
  const edge = new Mesh(
    track(new CylinderGeometry(STICKER.r, STICKER.r, 0.6, 24)),
    track(new MeshStandardMaterial({ color: '#e4ddf3', roughness: 0.6 })),
  );
  edge.rotation.x = Math.PI / 2;
  sticker.add(edge, face);
  sticker.visible = false;
  caseGroup.add(sticker);
  const stickerHome = world(STICKER.x, STICKER.y, CASE_3D.front + 0.5);
  const stickerFrom = world(STICKER.x + 60, STICKER.y - 70, CASE_3D.front + 50);

  // Air squeezed out of the gap on each landing, and the finale's sparkles.
  const puffs = buildPoints(PUFFS, 3.4, PAPER.clone(), track, true);
  puffs.mat.blending = NormalBlending;
  ctx.scene.add(puffs.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);

  const target = new Vector3();
  const tmp = new Vector3();
  const shoulder = new Vector3();
  const pullWorld = new Vector3();
  let x = sitAt(0);
  let walked = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let tagSwing = 0;
  let tagSpeed = 0;
  let wasDown = false;

  /** The lid's top at scene x, Pip's depth, before the case is squashed. */
  const lidTop = (at: number, p: number, squash: number, dome: number) => {
    const hinge = (SIT_Z - BACK_Z) / CASE_3D.depth;
    const across = Math.sin(Math.PI * ((at - MID_X) / CASE.w + 0.5));
    return (
      CASE.seam -
      LID_H -
      gapAlong(at, p, squash) * hinge -
      dome * across * Math.sin(Math.PI * Math.min(1, hinge * 1.1))
    );
  };

  return {
    update(progress, t, dt) {
      const p = safe(progress);
      const finale = p >= 1;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = caseFinale(Math.max(0, finaleFor));
      const bounce = finale ? { hop: 0, squash: 0 } : bounceAt(t);
      if (!finale) from = null;

      // The case: squashes a touch on every landing, slaps shut and settles smaller at the end.
      const open = (GAPE * (1 - p)) / GAPE;
      const dome = 1.5 + 3 * open - bounce.squash * 1.6;
      const sy = finale
        ? 1 - (1 - SETTLED) * beats.snap - 0.05 * beats.squash
        : 1 - 0.02 * bounce.squash;
      caseGroup.scale.y = sy;
      caseGroup.position.y = -CASE.bottom * (1 - sy);
      const toWorldY = (y: number) => -y * sy + caseGroup.position.y;
      lid.bend(finale ? 1 : p, bounce.squash, finale ? 1.5 * (1 - beats.snap) + 0.4 : dome);
      const mid = finale ? CASE.seam - LID_H - 0.4 : lidTop(MID_X, p, bounce.squash, dome);
      topHandle.position.set(MID_X, -(mid - 1.8), MID_Z);

      // Clothes in the gap: squeezed thinner as it closes, gone behind the pull.
      for (const c of clothes) {
        const g = finale ? 0 : gapAlong(c.x, p, bounce.squash);
        c.mesh.visible = g > 0.6;
        c.mesh.scale.set(c.wide, Math.max(0.01, g * 0.62), 5);
        c.mesh.position.set(c.x, -(CASE.seam - g / 2), CASE_3D.front - 4.2);
      }
      // The sock hangs out and swings, and is pulled in once the pull reaches it.
      const pullX = pullAt(p);
      const tuck = finale ? 1 : Math.min(1, Math.max(0, (pullX - (SOCK_X - 14)) / 14));
      sock.visible = tuck < 0.98;
      const sockGap = gapAlong(SOCK_X, p, bounce.squash);
      sock.position.set(SOCK_X, -(CASE.seam - sockGap / 2), CASE_3D.front + 1);
      sock.rotation.set(
        0.25 + 0.2 * Math.sin(t * 2.4),
        0,
        0.3 * Math.sin(t * 3.1) - bounce.squash * 0.3,
      );
      sock.scale.set(1, 1 - tuck, 1);

      // Zip teeth: meshed into one row behind the pull, two rows apart ahead of it.
      for (let i = 0; i < TEETH; i++) {
        const tx = ZIP.from + ((i + 0.5) * (ZIP.to - ZIP.from)) / TEETH;
        const g = finale ? 0 : gapAlong(tx, p, bounce.squash);
        const shut = g < 0.4;
        slot.position.set(tx, -(CASE.seam + (shut ? 0.5 : 0.9)), CASE_3D.front + 0.6);
        slot.updateMatrix();
        teeth.setMatrixAt(i * 2, slot.matrix);
        slot.position.set(
          tx + (shut ? 0.75 : 0),
          -(CASE.seam - g - (shut ? 0.5 : 0.9)),
          CASE_3D.front + 0.6,
        );
        slot.updateMatrix();
        teeth.setMatrixAt(i * 2 + 1, slot.matrix);
      }
      teeth.instanceMatrix.needsUpdate = true;
      pull.position.set(pullX, -(CASE.seam - 0.2), CASE_3D.front + 1.4);
      caseGroup.updateMatrixWorld(true);
      ring.getWorldPosition(pullWorld);

      // Pip scoots along the lid as the zip goes, sitting with its legs over the edge.
      const goal = sitAt(p);
      const before = x;
      x = follow(x, goal, 8, dt);
      x = Math.min(goal + 4, Math.max(goal - 4, x));
      walked += Math.abs(x - before) * 0.4;
      const seat = finale ? CASE.seam - LID_H : lidTop(x, p, bounce.squash, dome);
      const sitY = toWorldY(seat) + 2 - 9 * S;
      const standY = toWorldY(seat) - 1;
      const stand = finale ? beats.stand : 0;
      const hop = (finale ? beats.hop * 7 : bounce.hop * 5) * S;
      fox.root.position.set(x, sitY + (standY - sitY) * stand + hop, SIT_Z);
      fox.root.rotation.set(0.08 * (1 - stand), -0.35 * (1 - stand) + 0.1 * stand, 0);
      aliveness(fox, t, walked, 0);
      const legs = SIT_LEGS * (1 - stand) + Math.sin(t * 7) * 0.12 * (1 - stand);
      fox.legL.rotation.x = legs;
      fox.legR.rotation.x = SIT_LEGS * (1 - stand) - Math.sin(t * 7) * 0.12 * (1 - stand);
      fox.body.position.y = 9;
      fox.body.rotation.x = finale ? 0.2 * (1 - stand) : 0.22 + bounce.squash * 0.08;
      // Leaning toward the pull while tugging, upright once standing.
      fox.body.rotation.z = (finale ? 1 - stand : 1) * (0.2 + bounce.squash * 0.06);
      fox.shadow.visible = stand > 0.5;
      fox.root.updateMatrixWorld(true);

      if (finale && !from) from = snapshot(fox);

      // Left paw: holds the strap and tugs it, as far toward the pull as the arm goes.
      const tugging = !finale || beats.stand < 0.05;
      fox.armL.getWorldPosition(shoulder);
      const toPull = tmp.copy(pullWorld).sub(shoulder);
      const len = toPull.length();
      const arm = 13 * S;
      const tug = Math.sin(t * Math.PI * 2 * 1.6) * 0.08;
      target.copy(shoulder).addScaledVector(toPull.normalize(), Math.min(len, arm) * (0.95 - tug));
      fox.body.worldToLocal(target);
      reach(fox, 'L', target);
      // Right paw: pressed down on the lid beside Pip, bracing the squash.
      const press = world(x + 16, seat - 1, SIT_Z + 2, target);
      press.y = toWorldY(seat) + 1;
      fox.body.worldToLocal(press);
      reach(fox, 'R', press, new Vector3(0.6, -0.4, -0.6));

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.3) mixPose(fox, from, work, finaleFor / 0.3);
        if (beats.stand > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          const up = snapshot(fox);
          mixPose(fox, now, up, Math.min(1, beats.stand + beats.cheer));
        }
      }
      fox.root.updateMatrixWorld(true);

      // The strap: from the pull's ring to the paw while tugging, then dropped to hang.
      const paw = fox.gripL.getWorldPosition(tmp);
      if (tugging) strapEnd.position.copy(paw);
      else strapEnd.position.lerp(world(pullX + 1, CASE.seam + 12, CASE_3D.front + 3), 0.2);
      const reachOut = strapEnd.position.distanceTo(pullWorld);
      if (reachOut > STRAP_MAX) {
        strapEnd.position.sub(pullWorld).setLength(STRAP_MAX).add(pullWorld);
      }
      strap.position.copy(pullWorld);
      strap.lookAt(strapEnd.position);
      strap.scale.set(1, 1, Math.max(0.5, strapEnd.position.distanceTo(pullWorld)));

      // Pip watches the pull while it works, then looks out, beaming.
      if (!finale || beats.stand < 0.3) {
        fox.head.rotation.set(-0.35, -0.3, Math.sin(t * 3) * 0.05);
      } else fox.head.rotation.set(-0.05, 0.05, Math.sin(t * 6) * 0.08);
      const perk = finale ? 0.2 : bounce.hop * 0.15;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The tag swings on its cord, kicked by each landing and by the slam.
      const down = bounce.squash > 0.5;
      if (down && !wasDown) tagSpeed += 2.2;
      wasDown = down;
      if (finale && finaleFor < 0.05 && finaleFor >= 0) tagSpeed += 6;
      tagSpeed += (-tagSwing * 60 - tagSpeed * 3.2) * Math.min(dt, 1 / 30);
      tagSwing += tagSpeed * Math.min(dt, 1 / 30);
      tag.rotation.z = tagSwing * 0.3;

      // Air puffs out of the open gap ahead of the pull on every landing.
      for (let i = 0; i < PUFFS; i++) {
        const k = (t * 1.1 + hash(i)) % 1;
        const px = pullX + 8 + hash(i + 11) * Math.max(4, ZIP.to - pullX - 8);
        const g = finale ? 0 : gapAlong(px, p);
        const on = g > 1.5 ? 1 : 0;
        puffs.set(
          i,
          px + Math.sin(k * 5 + i) * 3,
          toWorldY(CASE.seam - g * 0.5) + k * 8 * on,
          CASE_3D.front + 1 + k * 16 * on,
        );
      }
      puffs.mat.opacity = finale ? 0 : 0.25 + bounce.squash * 0.5;
      puffs.done();

      // Finale: the sticker flies in spinning and slaps onto the front; sparkles.
      sticker.visible = finale && beats.sticker > 0;
      if (sticker.visible) {
        const k = beats.sticker;
        sticker.position.lerpVectors(stickerFrom, stickerHome, k);
        sticker.position.y += Math.sin(k * Math.PI) * 14;
        sticker.rotation.set(0, (1 - k) * Math.PI * 3, -0.14 - (1 - k) * 0.8);
        sticker.scale.setScalar(2.2 - 1.2 * k);
      }
      sparks.points.visible = finale && beats.sticker > 0.6;
      if (sparks.points.visible) {
        const age = finaleFor - 0.45;
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 40) * Math.PI * 2;
          const r = 8 + Math.min(1, age * 1.5) * (14 + hash(i + 60) * 30);
          const rise = ((age * 0.4 + hash(i + 80)) % 1) * 10;
          sparks.set(
            i,
            MID_X + Math.cos(a) * r * 1.6,
            -(CASE.seam - 6) + Math.sin(a) * r * 0.6 + rise,
            CASE_3D.front + 8,
          );
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
