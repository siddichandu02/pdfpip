/*
 * Merge scene in 3D. Pip stands on a step stool behind a tall glass jar of
 * coloured liquid and stirs it with a long wooden spoon (the handle always
 * passes through the opening), the other paw steadying the rim. The user's
 * pages splash in, sink in a slow spiral and dissolve, turning the liquid's
 * colour as real progress goes up, while bubbles and warm specks rise. The
 * finale lifts the spoon out, the jar shakes and flashes, and one bound
 * document rises up out of the liquid with a burst of sparkles. The jar
 * itself lives in jar3d.ts; the numbers in mergePlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import { buildTool } from '../../../pip3d/tools';
import { buildJar3D } from './jar3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  JAR_3D as JAR,
  MOUTH_R,
  LEAN,
  MERGE_SCALE as S,
  PIP_SPOT,
  PIP_TURN,
  PIVOT,
  SLOTS,
  SPOON_HANDLE,
  bowlAt,
  FINALE,
  finaleBeats,
  mergePlan,
  mouthCrossing,
  pageTrip,
  pawToss,
  PAW_TOSS,
  surfaceY,
} from './mergePlan';
import { crisp } from '../../../pip3d/look';

const PAGE = { w: 14, h: 18 };
/** Pages sink to this far above the jar's floor before they dissolve. */
const FLOOR_GAP = 14;
/** Different pictures the pages cycle through (more would only cost memory). */
const MAX_PICTURES = 8;
const SPARKS = 28;
/** The held page's size in Pip's model units (Pip is drawn bigger, so it ends up page sized). */
const HELD_SIZE = 0.62;
/** Free paw, in Pip's body space: resting up by the chest, and stretched toward the jar mid-flick. */
const PAW_REST = new Vector3(-13, 22, 8);
const PAW_FLICK = new Vector3(-3, 26, 12);
/** Which way the held page points (world space) at rest and at the end of the flick. */
const AIM_REST = new Vector3(-0.2, 1, 0.35);
const AIM_FLICK = new Vector3(0.9, 0.5, 0.2);
/** After stirring, the spoon rests on Pip's shoulder: paw by the chest, handle up and back. */
const STOW_PAW = new Vector3(8, 24, 9);
const STOW_AIM = new Vector3(-0.55, 1, -0.6);

/** A picture as a texture, drawn onto a small canvas first (SVG pictures without a size draw fine that way). */
function pictureTexture(url: string | undefined, track: Track) {
  const c = document.createElement('canvas');
  c.width = 112;
  c.height = 144;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  if (!g) return tex;
  // Plain ruled paper until (or unless) the picture arrives.
  g.fillStyle = '#fbf9ff';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#d6cfe8';
  for (let l = 0; l < 6; l++) g.fillRect(14, 22 + l * 18, l === 5 ? 44 : 84, 7);
  if (url) {
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(
        c.width / (img.naturalWidth || c.width),
        c.height / (img.naturalHeight || c.height),
      );
      const w = (img.naturalWidth || c.width) * scale;
      g.fillStyle = '#fbf9ff';
      g.fillRect(0, 0, c.width, c.height);
      // Top of the page, like the flat thumbnails (xMidYMin slice).
      g.drawImage(img, (c.width - w) / 2, 0, w, (img.naturalHeight || c.height) * scale);
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  return tex;
}

/** The finished document: a little bound booklet with the first page on its cover. */
function buildBooklet(ctx: PilotContext, cover: Texture) {
  const { track } = ctx;
  const group = new Group();
  const paper = track(
    new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.7, flatShading: true }),
  );
  const front = track(new MeshStandardMaterial({ map: cover, roughness: 0.7 }));
  const mats: Material[] = [paper, paper, paper, paper, front, paper];
  group.add(new Mesh(track(new BoxGeometry(34, 44, 5)), mats));
  const spine = new Mesh(
    track(new BoxGeometry(5, 44.6, 5.6)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5, flatShading: true })),
  );
  spine.position.x = -15;
  group.add(spine);
  group.visible = false;
  return group;
}

/** A tall wooden stool beside the jar for Pip to stand on: a seat, four splayed legs and a rung. */
function buildStool(track: Track) {
  const wood = track(
    new MeshStandardMaterial({ color: '#b4855a', roughness: 0.9, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#8f6542', roughness: 0.9, flatShading: true }),
  );
  const stool = new Group();
  const top = -PIP_SPOT.y;
  const ground = -JAR.bottom - 4;
  const tall = top - ground;
  const seat = new Mesh(track(new BoxGeometry(42, 5, 26)), wood);
  seat.position.y = top - 2.5;
  stool.add(seat);
  const leg = track(new CylinderGeometry(1.8, 2.3, tall, 5));
  for (const [x, z] of [
    [-17, -9],
    [17, -9],
    [-17, 9],
    [17, 9],
  ] as const) {
    const m = new Mesh(leg, dark);
    m.position.set(x * 1.08, ground + tall / 2, z * 1.08);
    m.rotation.set(z * -0.006, 0, x * 0.006);
    stool.add(m);
  }
  const rung = new Mesh(track(new BoxGeometry(38, 3, 3)), wood);
  rung.position.set(0, ground + tall * 0.38, 10);
  stool.add(rung);
  stool.position.set(PIP_SPOT.x, 0, PIP_SPOT.z);
  return stool;
}

/** A burst of sparkles that flies out of a point and fades. */
function buildSparks(ctx: PilotContext) {
  const { track } = ctx;
  const positions = new Float32Array(SPARKS * 3);
  const geo = track(new BufferGeometry());
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  const mat = track(
    new PointsMaterial({
      size: 3.4,
      color: new Color('#fff4c9'),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const points = new Points(geo, mat);
  points.renderOrder = 7;
  points.visible = false;
  // Each spark's direction, fixed: mostly up and out.
  const dirs = Array.from({ length: SPARKS }, (_, i) => {
    const a = (i / SPARKS) * Math.PI * 2;
    const up = 0.4 + ((i * 37) % 11) / 11;
    return new Vector3(Math.cos(a), up, Math.sin(a) * 0.6).normalize();
  });
  return {
    points,
    /** k: 0 to 1 through the burst, from `at` (world point). */
    set(at: Vector3, k: number) {
      points.visible = k > 0 && k < 1;
      if (!points.visible) return;
      const ease = 1 - (1 - k) ** 3;
      dirs.forEach((d, i) => {
        const reachOut = 34 * ease * (0.6 + ((i * 13) % 7) / 10);
        positions[i * 3] = at.x + d.x * reachOut;
        positions[i * 3 + 1] = at.y + d.y * reachOut - 10 * k * k;
        positions[i * 3 + 2] = at.z + d.z * reachOut;
      });
      (geo.attributes.position as BufferAttribute).needsUpdate = true;
      mat.opacity = 1 - k;
    },
  };
}

/** Builds the merge scene's 3D cast and returns its per-frame update. */
export function mergePilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const jar = buildJar3D(
    {
      accent: ctx.accent,
      turn: ctx.pip.clone().lerp(ctx.accent, 0.25),
      heat: new Color('#ffc857'),
    },
    track,
  );
  const jarSpot = new Group();
  jarSpot.position.set(JAR.cx, 0, 0);
  jarSpot.add(jar.group);
  ctx.scene.add(jarSpot);
  ctx.scene.add(buildStool(track));

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.armR.name = 'pip-shoulder-R';
  fox.gripR.name = 'pip-grip-R';
  fox.armL.name = 'pip-shoulder-L';
  fox.gripL.name = 'pip-grip-L';
  fox.root.scale.setScalar(S);
  fox.root.position.copy(world(PIP_SPOT.x, PIP_SPOT.y, PIP_SPOT.z));
  fox.root.rotation.set(0.06, PIP_TURN, 0);
  fox.body.rotation.x = LEAN;
  fox.shadow.visible = false;
  ctx.scene.add(fox.root);

  const spoon = buildTool('spoon', ctx.accent, track, { handle: SPOON_HANDLE });
  spoon.tip.name = 'spoon-tip';
  fox.gripR.add(spoon.group);

  // One texture per picture; pages swap between them on each trip.
  const pictures = ctx.thumbs.length
    ? ctx.thumbs.slice(0, MAX_PICTURES).map((u) => pictureTexture(u, track))
    : [pictureTexture(undefined, track)];

  const pageGeo = track(new PlaneGeometry(PAGE.w, PAGE.h));
  const pages = Array.from({ length: SLOTS }, (_, i) => {
    const mat = track(
      new MeshStandardMaterial({
        map: pictures[i % pictures.length] ?? null,
        side: DoubleSide,
        roughness: 0.8,
        transparent: true,
      }),
    );
    const page = new Mesh(pageGeo, mat);
    page.name = `jar-page-${i}`;
    page.renderOrder = 1;
    page.visible = false;
    jar.group.add(page);
    return { page, mat, since: -1, trip: -1, stage: '' };
  });

  // The page waiting in Pip's free paw, held by its bottom edge.
  const heldMat = track(
    new MeshStandardMaterial({ map: pictures[0] ?? null, side: DoubleSide, roughness: 0.8 }),
  );
  const held = new Mesh(pageGeo, heldMat);
  held.name = 'held-page';
  held.position.set(0, -PAGE.h * HELD_SIZE * 0.45, 1.2);
  held.rotation.set(0, 0, Math.PI);
  fox.gripL.add(held);

  const booklet = buildBooklet(ctx, pictures[0] ?? pictureTexture(undefined, track));
  booklet.name = 'booklet';
  ctx.scene.add(booklet);
  const sparks = buildSparks(ctx);
  ctx.scene.add(sparks.points);
  const sparkAt = world(JAR.cx, JAR.mouth - 10, 4);

  const target = new Vector3();
  const pivot = world(PIVOT.x, PIVOT.y, PIVOT.z);
  const aim = new Vector3();
  const pawAt = new Vector3();
  const pawAim = new Vector3();
  let heldCount = -1;
  const white = new Color('#ffffff');
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let stowFrom: ArmPose | null = null;
  let level = mergePlan(0).level;
  let blend = 0;
  let stir = 1;
  let stirT = 0;

  return {
    update(progress, t, dt) {
      const plan = mergePlan(progress);
      const finale = plan.act === 'finale';
      if (finale) finaleFor = finaleFor < 0 ? 0 : finaleFor + dt;
      else {
        finaleFor = -1;
        from = null;
        stowFrom = null;
      }
      const beats = finaleBeats(Math.max(0, finaleFor));
      aliveness(fox, t, 0, 0);

      // The jar drops in at the start, and shakes in the finale.
      const land = Math.min(1, t / 0.45);
      jarSpot.position.y = (1 - land) ** 2 * 30;
      jar.group.rotation.z = finale ? beats.shake * 0.04 : 0;
      jar.group.position.x = finale ? beats.shake * 2.2 : 0;

      // Liquid rises and turns colour with progress (eased, so a jump pours rather than snaps).
      level = follow(level, plan.level, 4, dt);
      blend = follow(blend, plan.blend, 2, dt);
      stir = follow(stir, finale ? 0 : 1, 3, dt);
      if (!finale) stirT += dt;
      const surface = surfaceY(level);
      const b = bowlAt(stirT);
      const cut = mouthCrossing(b);
      const flash = finale ? Math.sin(Math.min(1, beats.pop * 1.6) * Math.PI) : 0;
      jar.update({
        t,
        dt,
        surface,
        stir,
        spoon: { x: (cut.x + b.x) / 2 - JAR.cx, z: (cut.z + b.z) / 2 },
        blend,
        flash,
        busy: !finale || beats.pop < 0.8,
      });

      // Pages: each one splashes in, sinks in a spiral while it swirls, then dissolves.
      const spin = stirT * 0.9;
      const floorY = -JAR.bottom + FLOOR_GAP;
      pages.forEach((slot, i) => {
        const active = i < plan.inJar && beats.pagesLeft > 0;
        if (!active) {
          slot.page.visible = false;
          if (i >= plan.inJar) slot.since = -1;
          return;
        }
        // Stagger the slots so pages arrive one after another.
        if (slot.since < 0) slot.since = t - (i === 0 ? 0 : 0.2);
        const trip = pageTrip(t - slot.since + i * 0.55);
        if (trip.trip !== slot.trip) {
          slot.trip = trip.trip;
          slot.mat.map = pictures[(i + trip.trip * SLOTS) % pictures.length] ?? null;
          slot.mat.needsUpdate = true;
        }
        const a = (i / SLOTS) * Math.PI * 2 + spin + trip.k * (trip.stage === 'sink' ? 2.2 : 0);
        const r = 10 + (i % 3) * 6;
        let y: number;
        let ring = r;
        let fade = 1;
        let shrink = 1;
        if (trip.stage === 'drop') {
          const fall = trip.k * trip.k;
          y = -JAR.mouth + 10 + (-surface + JAR.mouth - 10) * fall;
          ring = r * 0.4 + r * 0.6 * trip.k;
        } else if (trip.stage === 'sink') {
          if (slot.stage === 'drop') jar.splash(Math.cos(a) * r, Math.sin(a) * r * 0.8, t);
          const ease = 1 - (1 - trip.k) ** 1.6;
          y = -surface - 3 + (floorY - -surface + 3) * ease;
        } else {
          y = floorY + Math.sin(trip.k * Math.PI) * 2;
          fade = 1 - trip.k;
          shrink = 1 - trip.k * 0.5;
        }
        slot.stage = trip.stage;
        slot.page.visible = true;
        slot.page.position.set(Math.cos(a) * ring, y, Math.sin(a) * ring * 0.8);
        slot.page.rotation.set(
          0.6 * Math.sin(t * 1.3 + i),
          -a + Math.PI / 2,
          0.35 * Math.cos(t * 0.9 + i) + (trip.stage === 'drop' ? trip.k * 2.4 : 0),
        );
        slot.page.scale.setScalar(shrink * (finale ? beats.pagesLeft : 1));
        // Dissolving pages take on the liquid's colour and fade into it.
        slot.mat.color.copy(white).lerp(ctx.accent, trip.stage === 'dissolve' ? trip.k * 0.8 : 0);
        slot.mat.opacity = fade * (finale ? beats.pagesLeft : 1);
      });

      // Pip stirs: the bowl circles low in the liquid, the handle through the opening.
      if (!finale || beats.lift < 1) {
        world(b.x, b.y, b.z, target);
        if (finale) target.y += beats.lift * 90;
        aim.subVectors(target, pivot).normalize();
        reachWithTip(fox, 'R', spoon, target, aim);
      }
      // The other paw holds up the next page and flicks it into the jar.
      const toss = pawToss(t);
      if (!finale || beats.cheer === 0) {
        const f = finale ? 0 : toss.flick;
        pawAt.lerpVectors(PAW_REST, PAW_FLICK, f);
        pawAt.y += Math.sin(t * 2.4) * 0.6 * (1 - f);
        pawAim.lerpVectors(AIM_REST, AIM_FLICK, f).normalize();
        holdAt(fox, 'L', pawAt, pawAim);
      }
      if (toss.count !== heldCount) {
        heldCount = toss.count;
        heldMat.map = pictures[(toss.count + 1) % pictures.length] ?? null;
        heldMat.needsUpdate = true;
      }
      held.visible = toss.holding && !finale;
      // A new page pops into the paw rather than appearing at full size.
      held.scale.setScalar(HELD_SIZE * Math.min(1, ((t % PAW_TOSS.cycle) + 0.05) / 0.25));
      // Spoon out: Pip swings it back onto its shoulder, then cheers with the free paw.
      if (finale && beats.lift >= 1) {
        if (beats.cheer === 0) {
          if (!stowFrom) stowFrom = snapshot(fox);
          holdAt(fox, 'R', STOW_PAW, STOW_AIM);
          mixPose(fox, stowFrom, snapshot(fox), Math.min(1, (finaleFor - FINALE.lift) / 0.3));
        } else {
          if (!from) from = snapshot(fox);
          cheer(fox, t);
          holdAt(fox, 'R', STOW_PAW, STOW_AIM);
          mixPose(fox, from, snapshot(fox), beats.cheer);
        }
      }

      // Pip watches the pot, then the booklet; leans back to cheer.
      fox.body.rotation.x = LEAN * (1 - beats.cheer * 0.7);
      fox.head.rotation.set(finale ? -0.3 * beats.pop : 0.4, Math.sin(t * 0.7) * 0.08, 0);
      fox.earL.rotation.z = 0.32 + (finale ? Math.sin(t * 16) * 0.1 * beats.cheer : 0);
      fox.earR.rotation.z = -0.32 - (finale ? Math.sin(t * 16) * 0.1 * beats.cheer : 0);

      // The bound document rises out of the liquid, clears the mouth with a sparkle, and hovers.
      booklet.visible = finale && beats.pop > 0;
      if (booklet.visible) {
        const k = beats.pop;
        const rise = 1 - (1 - k) ** 2.2;
        const startY = -surface - 22;
        const endY = -(JAR.mouth - 36);
        booklet.position.set(
          JAR.cx + jar.group.position.x + 10 * Math.max(0, k - 0.6) * 2.5,
          startY + (endY - startY) * rise + Math.sin(t * 2.2) * 1.4 * k,
          6 * k,
        );
        // Small while inside the jar (it has to pass the neck), full size once out.
        const out = Math.max(0, (k - 0.45) / 0.55);
        booklet.scale.setScalar(Math.min(0.62, (MOUTH_R * 2 - 6) / 34) + 0.38 * out);
        booklet.rotation.set(0.06, Math.sin(k * Math.PI * 2) * 0.5 - 0.2 * out, 0.05);
      }
      const burst = finale ? (beats.pop - 0.5) / 0.45 : -1;
      sparkAt.x = JAR.cx + jar.group.position.x;
      sparks.set(sparkAt, burst);
    },
  };
}
