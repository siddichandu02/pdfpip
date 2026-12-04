import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reach, reachWithTip } from '../../../pip3d/reach';
import { buildTool } from '../../../pip3d/tools';
import { aliveness, world, type Pilot, type PilotContext } from './pilot';
import {
  BELLY_R,
  JAR_3D as JAR,
  LEAN,
  MERGE_SCALE as S,
  MOUTH_R,
  PIP_SPOT,
  PIVOT,
  SLOTS,
  bowlAt,
  finaleBeats,
  mergePlan,
} from './mergePlan';

const PAGE = { w: 14, h: 18 };

/** A picture as a texture, drawn onto a small canvas first (SVG pictures without a size draw fine that way). */
function pictureTexture(url: string | undefined, track: Track) {
  const c = document.createElement('canvas');
  c.width = 112;
  c.height = 144;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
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

/** The glass jar: a lathe of the flat jar's outline, open at the top, with a thick rim. */
function buildJar(ctx: PilotContext) {
  const { track } = ctx;
  const jar = new Group();
  const top = -JAR.mouth;
  const bottom = -JAR.bottom;
  const profile = [
    [0, bottom],
    [BELLY_R - 7, bottom],
    [BELLY_R, bottom + 9],
    [BELLY_R, top - 34],
    [BELLY_R - 9, top - 14],
    [MOUTH_R, top - 7],
    [MOUTH_R, top],
  ].map(([r, y]) => new Vector2(r, y));
  const glass = new Mesh(
    track(new LatheGeometry(profile, 28)),
    track(
      new MeshStandardMaterial({
        color: '#dff3ff',
        transparent: true,
        opacity: 0.26,
        roughness: 0.05,
        metalness: 0.1,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  glass.renderOrder = 3;
  jar.add(glass);
  // A bright streak down the front left, like the flat jar's shine.
  const shine = new Mesh(
    track(new PlaneGeometry(3, 34)),
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    ),
  );
  shine.position.set(-BELLY_R * 0.62, bottom + 40, BELLY_R * 0.78);
  shine.rotation.y = -0.6;
  shine.renderOrder = 4;
  jar.add(shine);
  const rim = new Mesh(
    track(new TorusGeometry(MOUTH_R + 1, 2.6, 6, 24)),
    track(
      new MeshStandardMaterial({
        color: '#eef6ff',
        transparent: true,
        opacity: 0.55,
        roughness: 0.2,
      }),
    ),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = top;
  rim.renderOrder = 4;
  jar.add(rim);

  // The liquid: a tinted column that rises with progress.
  const liquid = new Mesh(
    track(new CylinderGeometry(BELLY_R - 3, BELLY_R - 7, 1, 28)),
    track(
      new MeshStandardMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0.3,
        roughness: 0.3,
        depthWrite: false,
      }),
    ),
  );
  liquid.renderOrder = 2;
  jar.add(liquid);

  // A swirl ring turning in the liquid.
  const swirl = new Mesh(
    track(new TorusGeometry(24, 0.9, 4, 32, Math.PI * 1.4)),
    track(
      new MeshBasicMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    ),
  );
  swirl.rotation.x = Math.PI / 2;
  swirl.renderOrder = 2;
  jar.add(swirl);

  const bubbleMat = track(
    new MeshStandardMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
    }),
  );
  const bubbles = Array.from({ length: 7 }, (_, i) => {
    const b = new Mesh(track(new SphereGeometry(1.3 + (i % 3) * 0.6, 8, 6)), bubbleMat);
    b.renderOrder = 2;
    jar.add(b);
    return b;
  });

  // The user's pages, swirling.
  const pages = Array.from({ length: SLOTS }, (_, i) => {
    const thumb = ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined;
    const page = new Mesh(
      track(new PlaneGeometry(PAGE.w, PAGE.h)),
      track(
        new MeshStandardMaterial({
          map: pictureTexture(thumb, track),
          side: DoubleSide,
          roughness: 0.8,
        }),
      ),
    );
    page.renderOrder = 1;
    page.visible = false;
    jar.add(page);
    return { page, landed: -1 };
  });

  return { jar, liquid, swirl, bubbles, pages, rimY: top };
}

/** The finished document: a little bound booklet with the first page on its cover. */
function buildBooklet(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  const paper = track(
    new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.7, flatShading: true }),
  );
  const cover = track(
    new MeshStandardMaterial({ map: pictureTexture(ctx.thumbs[0], track), roughness: 0.7 }),
  );
  const mats: Material[] = [paper, paper, paper, paper, cover, paper];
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

/** A wooden crate behind the jar for Pip to stand on. */
function buildCrate(track: Track) {
  const crate = new Mesh(
    track(new BoxGeometry(44, 30, 26)),
    track(new MeshStandardMaterial({ color: '#b4855a', roughness: 0.9, flatShading: true })),
  );
  crate.position.set(PIP_SPOT.x, -(PIP_SPOT.y + 15), PIP_SPOT.z);
  return crate;
}

/**
 * Merge pilot: a big 3D Pip stands on a crate behind a glass jar, leans over
 * it and stirs with a wooden spoon (the handle always passes through the
 * opening), its other paw steadying the rim. The user's pages drop in and
 * swirl as real progress fills the jar, while the flat helpers keep tossing
 * more. Finale: the spoon comes out, the jar shakes, one bound document pops
 * out of the top, and Pip cheers.
 */
export function mergePilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const parts = buildJar(ctx);
  const jarSpot = new Group();
  jarSpot.position.set(JAR.cx, 0, 0);
  jarSpot.add(parts.jar);
  ctx.scene.add(jarSpot);
  ctx.scene.add(buildCrate(track));

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.armR.name = 'pip-shoulder-R';
  fox.gripR.name = 'pip-grip-R';
  fox.root.scale.setScalar(S);
  fox.root.position.copy(world(PIP_SPOT.x, PIP_SPOT.y, PIP_SPOT.z));
  fox.root.rotation.set(0.08, 0.1, 0);
  fox.body.rotation.x = LEAN;
  fox.shadow.visible = false;
  ctx.scene.add(fox.root);

  const spoon = buildTool('spoon', ctx.accent, track);
  spoon.tip.name = 'spoon-tip';
  fox.gripR.add(spoon.group);

  const booklet = buildBooklet(ctx);
  booklet.name = 'booklet';
  ctx.scene.add(booklet);

  const target = new Vector3();
  const pivot = world(PIVOT.x, PIVOT.y, PIVOT.z);
  const aim = new Vector3();
  const rimPaw = new Vector3();
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let level = 0;
  let stirT = 0;

  return {
    update(progress, t, dt) {
      const plan = mergePlan(progress);
      const finale = plan.act === 'finale';
      if (finale) finaleFor = finaleFor < 0 ? 0 : finaleFor + dt;
      else {
        finaleFor = -1;
        from = null;
      }
      const beats = finaleBeats(Math.max(0, finaleFor));
      aliveness(fox, t, 0, 0);

      // The jar drops in at the start, and shakes in the finale.
      const land = Math.min(1, t / 0.45);
      jarSpot.position.y = (1 - land) ** 2 * 30;
      parts.jar.rotation.z = finale ? beats.shake * 0.05 : 0;
      parts.jar.position.x = finale ? beats.shake * 2.5 : 0;

      // Liquid rises with progress (eased so a jump in progress pours rather than snaps).
      level += (plan.level - level) * (1 - Math.exp(-4 * dt));
      const depth = (JAR.bottom - JAR.mouth - 10) * level;
      parts.liquid.scale.y = depth;
      parts.liquid.position.y = -JAR.bottom + depth / 2;
      const surface = -JAR.bottom + depth;

      if (!finale) stirT += dt;
      const spin = stirT * 0.9;
      parts.swirl.position.y = Math.min(surface - 4, -JAR.bottom + 30);
      parts.swirl.rotation.z = -spin * 2;
      parts.swirl.visible = !finale;
      parts.bubbles.forEach((b, i) => {
        const k = (t * (0.45 + (i % 3) * 0.12) + i / 7) % 1;
        b.position.set(
          Math.cos(i * 2.1) * 24,
          -JAR.bottom + 6 + k * (surface + JAR.bottom - 6),
          Math.sin(i * 2.1) * 18,
        );
        b.visible = !finale;
      });

      // Pages: each new one drops in from the mouth, then joins the swirl.
      parts.pages.forEach((slot, i) => {
        const inNow = i < plan.inJar;
        if (inNow && slot.landed < 0) slot.landed = t;
        if (!inNow) slot.landed = -1;
        slot.page.visible = inNow && beats.pagesLeft > 0;
        if (!slot.page.visible) return;
        const a = (i / SLOTS) * Math.PI * 2 + spin;
        const r = 14 + (i % 2) * 12;
        const swirlY = -JAR.bottom + 26 + Math.sin(t * 1.4 + i) * 3;
        const drop = Math.min(1, (t - slot.landed) / 0.6);
        const fall = 1 - (1 - drop) ** 2;
        slot.page.position.set(
          Math.cos(a) * r * fall,
          parts.rimY + 6 + (swirlY - parts.rimY - 6) * fall,
          Math.sin(a) * r * 0.8 * fall,
        );
        slot.page.rotation.set(
          0.5 * Math.sin(t + i),
          -a + Math.PI / 2,
          0.3 * Math.cos(t * 0.8 + i),
        );
        slot.page.scale.setScalar(finale ? beats.pagesLeft : 1);
      });

      // Pip stirs: the bowl circles in the swirl, the handle through the opening.
      if (!finale || beats.lift < 1) {
        const b = bowlAt(stirT);
        world(b.x, b.y, b.z, target);
        if (finale) target.y += beats.lift * 46;
        aim.subVectors(target, pivot).normalize();
        reachWithTip(fox, 'R', spoon, target, aim);
      }
      // The other paw steadies the jar by its rim.
      if (!finale || beats.cheer === 0) {
        world(JAR.cx - MOUTH_R - 2, JAR.mouth - 1, -8, rimPaw);
        rimPaw.x += parts.jar.position.x;
        fox.root.updateMatrixWorld(true);
        reach(fox, 'L', fox.body.worldToLocal(rimPaw.clone()));
        fox.gripL.quaternion.identity();
      }
      if (finale && beats.lift >= 1) {
        if (beats.cheer === 0) {
          holdAt(fox, 'R', new Vector3(10, 26, 10), new Vector3(0.1, 1, 0.2));
        } else {
          if (!from) from = snapshot(fox);
          cheer(fox, t);
          fox.gripR.quaternion.identity();
          const to = snapshot(fox);
          mixPose(fox, from, to, beats.cheer);
        }
      }

      // Pip watches the pot, then the booklet; leans back to cheer.
      fox.body.rotation.x = LEAN * (1 - beats.cheer * 0.7);
      fox.head.rotation.set(finale ? -0.25 * beats.pop : 0.35, Math.sin(t * 0.7) * 0.08, 0);
      fox.earL.rotation.z = 0.32 + (finale ? Math.sin(t * 16) * 0.1 * beats.cheer : 0);
      fox.earR.rotation.z = -0.32 - (finale ? Math.sin(t * 16) * 0.1 * beats.cheer : 0);

      // The bound document pops out with a spin and then hovers.
      booklet.visible = finale && beats.pop > 0;
      if (booklet.visible) {
        const k = beats.pop;
        const spring = 1 - Math.cos(k * Math.PI * 2.5) * (1 - k) ** 2;
        booklet.position.set(
          JAR.cx + 26 * k,
          -(JAR.mouth - 4) + spring * 54 + Math.sin(t * 2.2) * 1.5 * k,
          8 + 18 * k,
        );
        booklet.scale.setScalar(0.35 + 0.65 * Math.min(1, k * 1.4));
        booklet.rotation.set(0.08, (1 - k) * Math.PI * 2 - 0.25, 0.06);
      }
    },
  };
}
