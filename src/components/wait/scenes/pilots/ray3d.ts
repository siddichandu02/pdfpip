/*
 * Favicon maker scene in 3D. The user's picture stands on a lab pedestal in
 * the middle, with a size gauge behind it; a browser window waits along the
 * top with an empty icon spot in its tab, and a rack of little shelves stands
 * at the right. Pip, safety goggles up on its brow, holds a paper ray gun in
 * both paws. Between zaps the gun charges (its three coils light one by one,
 * sparks spiral into the muzzle and it glows), then it fires: the beam
 * reaches the picture exactly when the work counts the zap, rings run down
 * it, sparks burst off the picture, the gun kicks, the picture squashes down
 * to its next icon size and a copy of that size hops off onto its shelf next
 * to its label. Finale: the tiniest one flies up into the browser tab, the
 * tab's title fills in with a ping, Pip cheers and blows the smoke off the
 * muzzle. The numbers live in rayPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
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
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Texture,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { holdAt, reach, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash, photoTexture } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  FAV_3D,
  FAV_SIDE,
  FLOOR_Y,
  HOP,
  MUZZLE_3D,
  PIC_3D,
  RACK_3D,
  RACK_Y,
  RAY_PIP,
  RAY_SCALE as S,
  RAY_SIZES,
  RAY_TURN,
  TAB_3D,
  beamAt,
  chargeAt,
  copySide,
  hopArc,
  kickAt,
  raisedAt,
  rayFinale,
  side3d,
  squashAt,
  zapTrip,
  zapsAt,
} from './rayPlan';

const N = RAY_SIZES.length;
/** The gun from the paw to the muzzle, in model units. */
const GUN_LEN = 14.5;
/** The gun is drawn this much bigger than its model, so it reads next to the big Pip. */
const GUN_SCALE = 1.3;
const RINGS = 4;
const MOTES = 14;
const BURST = 18;
const SMOKE = 10;
const SPARKLES = 14;
/** Where the gun points while held low (world, from the paw). */
const LOW_AIM = new Vector3(0.55, -0.8, 0.25).normalize();
/** How far down the muzzle sits while held low. */
const LOW_DROP = 20;
const UP = new Vector3(0, 1, 0);

/** A paper ray gun: round tank at the back, ribbed body with three coils, flared dish and a glowing orb. */
function buildGun(track: Track, accent: Color, ray: Color) {
  const group = new Group();
  group.name = 'ray-gun';
  const paper = track(
    new MeshStandardMaterial({ color: '#ece8fb', roughness: 0.7, flatShading: true }),
  );
  const shell = track(
    new MeshStandardMaterial({ color: accent, roughness: 0.5, flatShading: true }),
  );
  const brass = track(
    new MeshStandardMaterial({ color: '#d6a74a', roughness: 0.35, metalness: 0.6 }),
  );
  const tank = new Mesh(track(new IcosahedronGeometry(3.4, 1)), shell);
  tank.position.y = 3;
  const tankBand = new Mesh(track(new TorusGeometry(3.3, 0.45, 5, 14)), brass);
  tankBand.position.y = 3;
  const body = new Mesh(track(new CylinderGeometry(1.9, 2.4, 11, 10)), paper);
  body.position.y = -4.5;
  const coils = [-2.2, -5, -7.8].map((y) => {
    const mat = track(
      new MeshStandardMaterial({
        color: '#9a93b8',
        emissive: ray.clone(),
        emissiveIntensity: 0,
        roughness: 0.4,
      }),
    );
    const coil = new Mesh(track(new TorusGeometry(2.55, 0.55, 6, 16)), mat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = y;
    return { coil, mat };
  });
  const fins = [0, 1, 2].map((k) => {
    const fin = new Mesh(track(new BoxGeometry(0.4, 5, 3.2)), shell);
    const a = (k / 3) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 2.6, -1, Math.sin(a) * 2.6);
    fin.rotation.y = -a;
    return fin;
  });
  const dish = new Mesh(track(new ConeGeometry(4, 3.2, 14, 1, true)), brass);
  dish.position.y = -11.4;
  const dishInner = new Mesh(
    track(new ConeGeometry(3.7, 2.8, 14, 1, true)),
    track(new MeshStandardMaterial({ color: '#2c2440', roughness: 0.6, side: DoubleSide })),
  );
  dishInner.position.y = -11.6;
  const orbMat = track(new MeshBasicMaterial({ color: ray.clone() }));
  const orb = new Mesh(track(new SphereGeometry(1.4, 12, 10)), orbMat);
  orb.position.y = -13;
  const fore = new Object3D();
  fore.name = 'gun-fore';
  fore.position.set(0, -4, 2);
  const tip = new Object3D();
  tip.name = 'gun-muzzle';
  tip.position.y = -GUN_LEN;
  group.add(tank, tankBand, body, ...coils.map((c) => c.coil), ...fins, dish, dishInner, orb);
  group.add(fore, tip);
  group.scale.setScalar(GUN_SCALE);
  const tool: Tool = { group, tip };
  return {
    tool,
    fore,
    /** Lights the coils one by one as the charge builds, and swells the orb. */
    set(charge: number, flash: number) {
      coils.forEach((c, i) => {
        const on = Math.min(1, Math.max(0, charge * 3 - i));
        c.mat.emissiveIntensity = on * 1.4 + flash;
      });
      orb.scale.setScalar(0.7 + charge * 0.6 + flash * 0.5);
      orbMat.color.copy(ray).lerp(new Color('#ffffff'), Math.min(1, charge * 0.5 + flash));
    },
  };
}

/** Lab goggles pushed up on Pip's brow: a strap round the head and two round tinted lenses. */
function buildGoggles(fox: Fox, track: Track, accent: Color) {
  const goggles = new Group();
  goggles.name = 'goggles';
  const strap = new Mesh(
    track(new TorusGeometry(13.6, 1.1, 5, 18)),
    track(new MeshStandardMaterial({ color: '#2c2440', roughness: 0.9, flatShading: true })),
  );
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(1.04, 0.46, 1);
  goggles.add(strap);
  const rim = track(
    new MeshStandardMaterial({ color: accent, roughness: 0.4, metalness: 0.2, flatShading: true }),
  );
  const lens = track(
    new MeshStandardMaterial({
      color: '#bfe9ff',
      roughness: 0.05,
      transparent: true,
      opacity: 0.6,
      emissive: new Color('#4cc9f0'),
      emissiveIntensity: 0.2,
    }),
  );
  [-1, 1].forEach((side) => {
    const cup = new Mesh(track(new CylinderGeometry(3.2, 3.2, 2, 12)), rim);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(side * 5, 0.6, 6.4);
    const glass = new Mesh(track(new CircleGeometry(2.6, 14)), lens);
    glass.position.set(side * 5, 0.6, 7.45);
    const glint = new Mesh(
      track(new PlaneGeometry(0.6, 2.2)),
      track(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 })),
    );
    glint.position.set(side * 5 + 1, 1.2, 7.5);
    glint.rotation.z = -0.5;
    goggles.add(cup, glass, glint);
  });
  goggles.position.set(0, 22.4, 0.6);
  goggles.rotation.x = -0.12;
  fox.head.add(goggles);
  return goggles;
}

/** A canvas with the size written on it, for the rack's labels. */
function labelTexture(track: Track, text: string, color: string) {
  return canvasTexture(track, 96, 48, (g) => {
    g.fillStyle = '#fbf9ff';
    g.beginPath();
    g.roundRect(2, 4, 92, 40, 10);
    g.fill();
    g.fillStyle = color;
    g.font = '800 30px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 48, 25);
  }).tex;
}

/** The size gauge behind the picture: a tall card with ticks every few units. */
function gaugeTexture(track: Track) {
  return canvasTexture(track, 32, 256, (g) => {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, 32, 256);
    g.fillStyle = '#3b3358';
    for (let i = 0; i <= 32; i++) {
      const long = i % 4 === 0;
      g.globalAlpha = long ? 0.7 : 0.35;
      g.fillRect(0, 256 - i * 8 - 1, long ? 18 : 9, 2);
    }
  }).tex;
}

/** A square picture with a white mount behind it, its middle at the origin, one unit across. */
function buildPicture(track: Track, map: Texture, name: string) {
  const group = new Group();
  group.name = name;
  const mount = new Mesh(
    track(new BoxGeometry(1.08, 1.08, 0.05)),
    track(new MeshStandardMaterial({ color: '#f5f3ff', roughness: 0.8 })),
  );
  mount.position.z = -0.03;
  const face = new Mesh(track(new PlaneGeometry(1, 1)), track(new MeshBasicMaterial({ map })));
  group.add(mount, face);
  return group;
}

/** Builds the favicon scene's 3D cast and returns its per-frame update. */
export function rayPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const mat = (color: string | Color, extra: Record<string, unknown> = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra }));
  const rayColor = new Color(
    ctx.accent.getHex() === new Color('#3ddc97').getHex() ? '#ffc857' : '#3ddc97',
  );
  const ink = '#3b3358';
  const photoMap = photoTexture(track, ctx.thumbs[0], ctx.accent, 160, 160);

  // A rubber lab mat under the pedestal, with a target ring in the accent.
  const matDisc = new Mesh(track(new CircleGeometry(30, 28)), mat('#3b3358', { roughness: 0.95 }));
  matDisc.rotation.x = -Math.PI / 2;
  matDisc.position.copy(world(PIC_3D.x, FLOOR_Y - 0.1, PIC_3D.z + 6));
  ctx.scene.add(matDisc);
  const target = new Mesh(
    track(new RingGeometry(18, 21, 28)),
    track(new MeshBasicMaterial({ color: ctx.accent })),
  );
  target.rotation.x = -Math.PI / 2;
  target.position.copy(world(PIC_3D.x, FLOOR_Y - 0.2, PIC_3D.z + 6));
  ctx.scene.add(target);

  // The pedestal: a foot, a column and a top with a brass rim.
  const metal = mat('#cfcae3', { roughness: 0.4, metalness: 0.4 });
  const brass = mat('#d6a74a', { roughness: 0.35, metalness: 0.6 });
  const colH = FLOOR_Y - PIC_3D.base;
  const foot = new Mesh(track(new CylinderGeometry(12, 14, 4, 16)), metal);
  foot.position.copy(world(PIC_3D.x, FLOOR_Y - 2, PIC_3D.z));
  const column = new Mesh(track(new CylinderGeometry(5, 6, colH - 6, 12)), metal);
  column.position.copy(world(PIC_3D.x, FLOOR_Y - colH / 2 - 1, PIC_3D.z));
  const top = new Mesh(track(new CylinderGeometry(16, 14, 3, 18)), metal);
  top.position.copy(world(PIC_3D.x, PIC_3D.base + 1.5, PIC_3D.z));
  const rim = new Mesh(track(new TorusGeometry(16, 0.7, 6, 22)), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(world(PIC_3D.x, PIC_3D.base, PIC_3D.z));
  ctx.scene.add(foot, column, top, rim);
  // Two little clips that hold the picture up, and a light under the rim that flashes on each hit.
  const clipMat = mat('#2c2440');
  [-1, 1].forEach((s) => {
    const clip = new Mesh(track(new BoxGeometry(2, 5, 2)), clipMat);
    clip.position.copy(world(PIC_3D.x + s * 9, PIC_3D.base - 2.5, PIC_3D.z - 2));
    ctx.scene.add(clip);
  });

  // The size gauge behind the picture, with a marker that slides down to the picture's top.
  const GAUGE_H = PIC_3D.side + 10;
  const gauge = new Mesh(
    track(new PlaneGeometry(6, GAUGE_H)),
    track(new MeshStandardMaterial({ map: gaugeTexture(track), roughness: 0.8 })),
  );
  gauge.position.copy(world(PIC_3D.x + 36, PIC_3D.base - GAUGE_H / 2, PIC_3D.z - 14));
  ctx.scene.add(gauge);
  const gaugePost = new Mesh(
    track(new BoxGeometry(1.6, FLOOR_Y - PIC_3D.base + GAUGE_H, 1.6)),
    metal,
  );
  gaugePost.position.copy(
    world(PIC_3D.x + 39.8, FLOOR_Y - (FLOOR_Y - PIC_3D.base + GAUGE_H) / 2, PIC_3D.z - 14.5),
  );
  ctx.scene.add(gaugePost);
  const marker = new Mesh(
    track(new ConeGeometry(2.2, 4, 3)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.5, flatShading: true })),
  );
  marker.name = 'gauge-marker';
  marker.rotation.z = Math.PI / 2;
  ctx.scene.add(marker);

  // The picture itself, standing on the pedestal.
  const picture = buildPicture(track, photoMap, 'picture');
  ctx.scene.add(picture);

  // The rack: a post, a shelf per size, a label and (once zapped) a copy of that size on each.
  const wood = mat('#b9834f');
  const post = new Mesh(
    track(new BoxGeometry(2.4, FLOOR_Y - RACK_3D.top + 8, 2.4)),
    mat('#8a6a52'),
  );
  post.position.copy(
    world(RACK_3D.x + 15, FLOOR_Y - (FLOOR_Y - RACK_3D.top + 8) / 2, RACK_3D.z - 4),
  );
  ctx.scene.add(post);
  const rackFoot = new Mesh(track(new BoxGeometry(14, 2, 10)), mat('#8a6a52'));
  rackFoot.position.copy(world(RACK_3D.x + 12, FLOOR_Y - 1, RACK_3D.z - 2));
  ctx.scene.add(rackFoot);
  const copies = RAY_SIZES.map((size, i) => {
    const y = RACK_Y[i] ?? 0;
    const board = new Mesh(track(new BoxGeometry(30, 1.6, 9)), wood);
    board.position.copy(world(RACK_3D.x, y + 0.8, RACK_3D.z));
    const label = new Mesh(
      track(new PlaneGeometry(12, 6)),
      track(
        new MeshBasicMaterial({ map: labelTexture(track, size.label, ink), transparent: true }),
      ),
    );
    label.position.copy(world(RACK_3D.x - 22, y - 3.2, RACK_3D.z + 4));
    ctx.scene.add(board, label);
    const copy = buildPicture(track, photoMap, `copy-${i}`);
    const side = copySide(i);
    copy.scale.setScalar(side);
    copy.visible = false;
    ctx.scene.add(copy);
    return {
      copy,
      side,
      slot: world(RACK_3D.x, y - side / 2, RACK_3D.z + 1.5),
      from: new Vector3(),
      hopAt: -1,
    };
  });

  // The browser window along the top: frame, tab, empty icon spot, title and a close cross.
  const browser = new Group();
  browser.name = 'browser';
  const frame = new Mesh(
    track(new BoxGeometry(TAB_3D.w, TAB_3D.h, 2)),
    mat('#dcd6ee', { flatShading: false }),
  );
  frame.position.copy(world(TAB_3D.x + TAB_3D.w / 2, TAB_3D.y + TAB_3D.h / 2, TAB_3D.z - 2));
  const tab = new Mesh(track(new BoxGeometry(70, 14, 1.4)), mat('#fbf9ff', { flatShading: false }));
  tab.position.copy(world(FAV_3D.x + 28, FAV_3D.y, TAB_3D.z));
  browser.add(frame, tab);
  [0, 1, 2].forEach((k) => {
    const dot = new Mesh(
      track(new CircleGeometry(1.4, 10)),
      track(new MeshBasicMaterial({ color: ['#ff6b8b', '#ffc857', '#3ddc97'][k] })),
    );
    dot.position.copy(world(TAB_3D.x + 6 + k * 4.6, FAV_3D.y, TAB_3D.z - 0.9));
    browser.add(dot);
  });
  const slotMat = track(new MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.4 }));
  const slot = new Group();
  slot.name = 'icon-slot';
  [
    [0, FAV_SIDE / 2 + 0.6, FAV_SIDE + 1.6, 0.4],
    [0, -FAV_SIDE / 2 - 0.6, FAV_SIDE + 1.6, 0.4],
    [FAV_SIDE / 2 + 0.6, 0, 0.4, FAV_SIDE + 1.6],
    [-FAV_SIDE / 2 - 0.6, 0, 0.4, FAV_SIDE + 1.6],
  ].forEach(([x = 0, y = 0, w = 1, h = 1]) => {
    const edge = new Mesh(track(new PlaneGeometry(w, h)), slotMat);
    edge.position.set(x, y, 0);
    slot.add(edge);
  });
  slot.position.copy(world(FAV_3D.x, FAV_3D.y, TAB_3D.z + 0.8));
  browser.add(slot);
  const titleGeo = track(new BoxGeometry(1, 2.6, 0.4));
  titleGeo.translate(0.5, 0, 0);
  const title = new Mesh(
    titleGeo,
    track(new MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.45 })),
  );
  title.name = 'tab-title';
  title.position.copy(world(FAV_3D.x + 7, FAV_3D.y, TAB_3D.z + 0.8));
  title.scale.x = 18;
  browser.add(title);
  [-1, 1].forEach((s) => {
    const bar = new Mesh(track(new BoxGeometry(4, 0.6, 0.4)), slotMat);
    bar.position.copy(world(FAV_3D.x + 56, FAV_3D.y, TAB_3D.z + 0.8));
    bar.rotation.z = (s * Math.PI) / 4;
    browser.add(bar);
  });
  ctx.scene.add(browser);
  const ping = new Mesh(
    track(new RingGeometry(4, 5, 24)),
    track(
      new MeshBasicMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  ping.position.copy(world(FAV_3D.x, FAV_3D.y, TAB_3D.z + 1.2));
  ctx.scene.add(ping);

  // Pip, its goggles and the ray gun.
  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  buildGoggles(fox, track, ctx.accent);
  const gun = buildGun(track, ctx.accent, rayColor);
  fox.gripL.add(gun.tool.group);

  // The beam: a soft outer glow and a bright core, with rings running down it.
  const beamGroup = new Group();
  beamGroup.name = 'beam';
  const glowGeo = track(new CylinderGeometry(2.4, 3.6, 1, 14, 1, true));
  glowGeo.translate(0, 0.5, 0);
  const glowMat = track(
    new MeshBasicMaterial({
      color: rayColor,
      transparent: true,
      opacity: 0.4,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const coreGeo = track(new CylinderGeometry(0.8, 1.1, 1, 10));
  coreGeo.translate(0, 0.5, 0);
  const coreMat = track(
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.9,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glow = new Mesh(glowGeo, glowMat);
  const core = new Mesh(coreGeo, coreMat);
  beamGroup.add(glow, core);
  const ringMat = track(
    new MeshBasicMaterial({
      color: rayColor,
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const rings = Array.from({ length: RINGS }, () => {
    const r = new Mesh(track(new TorusGeometry(3, 0.45, 5, 18)), ringMat);
    r.rotation.x = Math.PI / 2;
    beamGroup.add(r);
    return r;
  });
  beamGroup.visible = false;
  ctx.scene.add(beamGroup);

  // Charge sparks spiralling in, a burst off the picture on each hit, smoke off the muzzle, finale sparkles.
  const motes = buildPoints(MOTES, 3.4, rayColor, track, true);
  const burst = buildPoints(BURST, 4.2, rayColor, track, true);
  const smoke = buildPoints(SMOKE, 6, new Color('#e9e5fb'), track, false);
  const sparkles = buildPoints(SPARKLES, 5, new Color('#fff4c9'), track, true);
  ctx.scene.add(motes.points, burst.points, smoke.points, sparkles.points);
  const muzzleLight = new PointLight(rayColor, 0, 70, 1.6);
  const hitLight = new PointLight(rayColor, 0, 90, 1.6);
  hitLight.position.copy(world(PIC_3D.x, PIC_3D.base - PIC_3D.side / 2, PIC_3D.z + 16));
  ctx.scene.add(muzzleLight, hitLight);

  const muzzleW = new Vector3();
  const aimV = new Vector3();
  const tipTarget = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const pawR = new Vector3();
  let lastZaps = 0;
  let landedAt = -10;
  let finaleFor = -1;
  let headX = 0;
  let headY = 0;

  return {
    update(progress, t, dt) {
      const trip = zapTrip(progress);
      const finale = trip.step === 'finale';
      const zaps = zapsAt(Number.isFinite(progress) ? progress : 0);
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = rayFinale(Math.max(0, finaleFor));

      // A new zap landed: start the squash and send a copy of the new size to its shelf.
      if (zaps > lastZaps) {
        landedAt = t;
        for (let i = lastZaps; i < zaps; i++) {
          const c = copies[i];
          if (!c) continue;
          c.hopAt = t;
          world(PIC_3D.x, PIC_3D.base - side3d(i + 1) / 2, PIC_3D.z + 2, c.from);
        }
      } else if (zaps < lastZaps) {
        // Back at the start (the lab's "Play again"): empty the rack.
        copies.forEach((c, i) => {
          if (i >= zaps) c.hopAt = -1;
        });
        landedAt = -10;
      }
      lastZaps = zaps;

      // Pip: turned toward the picture, a lean into each shot, a hop in the finale.
      fox.root.position.copy(world(RAY_PIP.x, FLOOR_Y - beats.hop * 7, RAY_PIP.z));
      fox.root.rotation.set(0.03, RAY_TURN - beats.cheer * 0.45, 0);
      aliveness(fox, t, 0, 0);
      const kick = kickAt(trip);
      fox.body.rotation.x = trip.step === 'fire' ? 0.08 : -kick * 0.12;
      fox.root.updateMatrixWorld(true);

      // The picture: its size for the zaps so far, squashing after each hit; flies to the tab in the finale.
      const side = side3d(zaps);
      const sq = squashAt(t - landedAt);
      const fly = finale ? beats.fly : 0;
      world(PIC_3D.x, PIC_3D.base - (side * sq.y) / 2, PIC_3D.z + 2, a);
      world(FAV_3D.x, FAV_3D.y, TAB_3D.z + 1.6, b);
      picture.position.lerpVectors(a, b, fly);
      picture.position.y += Math.sin(fly * Math.PI) * 30;
      picture.position.z += Math.sin(fly * Math.PI) * 18;
      const shrink = 1 + (FAV_SIDE / side - 1) * fly;
      picture.scale.set(side * sq.x * shrink, side * sq.y * shrink, side);
      picture.rotation.set(0, 0, Math.sin(fly * Math.PI) * Math.PI * 0.9);
      // Without the squash or the flight, the marker sits at the picture's top edge.
      marker.position.copy(
        world(PIC_3D.x + 31.5, PIC_3D.base - side * sq.y * (1 - fly), PIC_3D.z - 12),
      );

      // The gun: low at the start and end, aimed at the picture while working, kicking after a hit.
      const raised = raisedAt(trip);
      world(MUZZLE_3D.x, MUZZLE_3D.y, MUZZLE_3D.z, tipTarget);
      world(PIC_3D.x, PIC_3D.base - side / 2, PIC_3D.z + 2, a);
      aimV.subVectors(a, tipTarget).normalize();
      if (!finale) {
        aimV.lerp(LOW_AIM, 1 - raised).normalize();
        tipTarget.y -= (1 - raised) * LOW_DROP;
        tipTarget.x -= (1 - raised) * 6;
        tipTarget.addScaledVector(aimV, -kick * 4);
        tipTarget.y += kick * 2;
        if (trip.step === 'charge') tipTarget.y += Math.sin(t * 40) * 0.15 * trip.k;
        reachWithTip(fox, 'L', gun.tool, tipTarget, aimV);
        // The other paw steadies the gun under its body.
        fox.root.updateMatrixWorld(true);
        gun.fore.getWorldPosition(pawR);
        fox.body.worldToLocal(pawR);
        reach(fox, 'R', pawR, new Vector3(0.6, -1, 0.2));
      } else {
        // Finale: the gun held up by the muzzle, then brought to the snout to blow off the smoke.
        const up = a.set(-15 + beats.blow * 8, 27 + beats.blow * 3, 4 + beats.blow * 7);
        holdAt(
          fox,
          'L',
          up,
          b
            .copy(UP)
            .lerp(new Vector3(0.6, 0.6, 0.3), beats.blow)
            .normalize(),
        );
        holdAt(
          fox,
          'R',
          new Vector3(10, 22 + beats.cheer * 14, 6),
          new Vector3(0.3, 1, 0.2).normalize(),
        );
      }
      const charge = chargeAt(trip);
      const flash = Math.max(0, 1 - (t - landedAt) / 0.25);
      gun.set(charge, finale ? 0 : flash);
      gun.tool.tip.getWorldPosition(muzzleW);
      muzzleLight.position.copy(muzzleW);
      muzzleLight.intensity = (charge * 260 + flash * 400) * (finale ? 0 : 1);

      // Pip's head follows the picture, then looks up at the tab, then down at the muzzle.
      const wantY = finale ? -0.5 + beats.blow * 0.6 : -0.25;
      const wantX = finale ? -0.35 + beats.blow * 0.55 : trip.step === 'fire' ? 0.06 : 0;
      headY = follow(headY, wantY, 6, dt);
      headX = follow(headX, wantX, 6, dt);
      fox.head.rotation.set(headX, headY, 0);
      const perk = finale ? 0.2 : trip.step === 'fire' ? 0.14 : trip.step === 'settle' ? -0.1 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The beam from the muzzle to the picture's face, rings running down it.
      const reachK = beamAt(trip);
      beamGroup.visible = reachK > 0.01;
      if (beamGroup.visible) {
        world(PIC_3D.x - side / 2 + 2, PIC_3D.base - side / 2, PIC_3D.z + 2, a);
        const dir = b.subVectors(a, muzzleW);
        const len = dir.length() * reachK;
        dir.normalize();
        beamGroup.position.copy(muzzleW);
        beamGroup.quaternion.setFromUnitVectors(UP, dir);
        glow.scale.set(1 + Math.sin(t * 30) * 0.1, len, 1 + Math.sin(t * 30) * 0.1);
        core.scale.set(1, len, 1);
        glowMat.opacity = 0.35 + Math.sin(t * 25) * 0.08;
        rings.forEach((r, i) => {
          const k = (t * 2.2 + i / RINGS) % 1;
          r.position.set(0, k * len, 0);
          r.scale.setScalar(1.2 - k * 0.5);
        });
      }

      // Charge sparks spiral into the muzzle.
      motes.points.visible = trip.step === 'charge';
      if (motes.points.visible) {
        for (let i = 0; i < MOTES; i++) {
          const k = (t * 1.4 + i / MOTES) % 1;
          const r = (1 - k) * 9;
          const ang = i * 2.4 + t * 6;
          motes.set(
            i,
            muzzleW.x + Math.cos(ang) * r,
            muzzleW.y + Math.sin(ang) * r,
            muzzleW.z + (1 - k) * 4,
          );
        }
        motes.mat.opacity = 0.4 + trip.k * 0.6;
        motes.done();
      }

      // A burst of sparks off the picture and a flash of light on each hit.
      const since = t - landedAt;
      burst.points.visible = since >= 0 && since < 0.6 && !finale;
      if (burst.points.visible) {
        world(PIC_3D.x - side / 2, PIC_3D.base - side / 2, PIC_3D.z + 3, a);
        for (let i = 0; i < BURST; i++) {
          const ang = hash(i + 3) * Math.PI * 2;
          const sp = 14 + hash(i + 9) * 22;
          burst.set(
            i,
            a.x + Math.cos(ang) * sp * since - since * 6,
            a.y + Math.sin(ang) * sp * since - since * since * 40,
            a.z + hash(i + 17) * 10 * since,
          );
        }
        burst.mat.opacity = 1 - since / 0.6;
        burst.done();
      }
      hitLight.intensity = flash * 700;
      hitLight.color.copy(rayColor);

      // The copies hop from the pedestal onto their shelves.
      copies.forEach((c, i) => {
        const shown = c.hopAt >= 0 && !(finale && i === N - 1);
        c.copy.visible = shown;
        if (!shown) return;
        const e = Math.min(1, (t - c.hopAt) / HOP);
        const p = hopArc(c.from, c.slot, e, 18);
        c.copy.position.set(p.x, p.y, p.z);
        c.copy.rotation.set(0, Math.sin(e * Math.PI) * 0.6, (1 - e) * -0.8 * Math.sin(e * Math.PI));
        const land = e >= 1 ? squashAt(t - c.hopAt - HOP) : { x: 1, y: 1 };
        c.copy.scale.set(c.side * land.x, c.side * land.y, c.side);
      });

      // The tab: its title fills in and it pings once the icon is in.
      title.scale.x = 18 + 26 * beats.title;
      slotMat.opacity = finale && beats.fly > 0.95 ? 0.15 : 0.4;
      const pingK = finale ? Math.min(1, Math.max(0, (finaleFor - 0.9) / 0.6)) : 1;
      ping.scale.setScalar(1 + pingK * 2.2);
      (ping.material as MeshBasicMaterial).opacity = finale && pingK < 1 ? (1 - pingK) * 0.9 : 0;

      // Smoke curls off the muzzle while Pip blows on it.
      smoke.points.visible = finale && beats.blow > 0.05;
      if (smoke.points.visible) {
        for (let i = 0; i < SMOKE; i++) {
          const k = (finaleFor * 0.8 + i / SMOKE) % 1;
          smoke.set(
            i,
            muzzleW.x + Math.sin(k * 6 + i) * 2 * k + k * 6,
            muzzleW.y + k * 16,
            muzzleW.z + 1,
          );
        }
        smoke.mat.opacity = 0.55 * beats.blow;
        smoke.done();
      }

      // Finale sparkles round the tab and over the rack.
      sparkles.points.visible = finale;
      if (finale) {
        for (let i = 0; i < SPARKLES; i++) {
          const k = (finaleFor * 0.7 + hash(i + 70)) % 1;
          const nearTab = i % 2 === 0;
          sparkles.set(
            i,
            nearTab ? FAV_3D.x - 10 + hash(i + 80) * 60 : RACK_3D.x - 18 + hash(i + 80) * 34,
            nearTab ? -(FAV_3D.y + 20) + k * 18 : -(RACK_3D.top + hash(i + 85) * 90) + k * 20,
            TAB_3D.z + 10 + hash(i + 90) * 20,
          );
        }
        sparkles.mat.opacity = Math.min(1, finaleFor * 2) * 0.9;
        sparkles.done();
      }
    },
  };
}
