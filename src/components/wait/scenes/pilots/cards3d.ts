/*
 * Organize scene in 3D. A little card table with a felt top that leans
 * toward the viewer, a lamp hanging over it with dust drifting in its light.
 * The user's pages lie face down in a messy spread on the right; Pip stands
 * behind the table in a dealer's visor and arm garters. For each page, as
 * real progress gets there, Pip's right paw reaches out with a telescopic
 * croupier's rake and drags the next card in; the left paw pinches it, turns
 * it over and holds it up to show the page, then winds up and flicks it
 * spinning across the felt onto the neat pile on the left, where it slides
 * to a stop with a puff. A flip placard and a stack of chips count the pile.
 * Finale: the rake is laid down, the pile squares itself, a paper band wraps
 * round it, the mark under it lights up in the tool colour and Pip cheers
 * with a hop among sparkles. The numbers live in cardsPlan.ts.
 */
import {
  AdditiveBlending,
  BoxGeometry,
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
  Vector3,
  type Material,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot, type ArmPose } from '../../../pip3d/moves';
import { holdAt, reachWithTip } from '../../../pip3d/reach';
import type { Tool } from '../../../pip3d/tools';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import { grabberGrip } from './shredderPlan';
import {
  ARM_REACH,
  CARD_3D,
  CHIPS,
  DEAL_PIP,
  DEAL_SCALE as S,
  FELT,
  PILE,
  PLACARD,
  RAKE_MAX,
  RAKE_MIN,
  RAKE_PARK,
  activeDeal,
  dealAt,
  dealCount,
  dealFinale,
  flightAt,
  flipAt,
  heldCard,
  landedAt,
  messCard,
  onFelt,
  pawAt,
  pileSpot,
  pileTwist,
  rakeAt,
  rakeLength,
  safe,
  tiltOf,
} from './cardsPlan';

const INK = new Color('#1b1633');
const PAPER = new Color('#fbf9ff');
/** Card spines cycle through the palette, as on the flat cards. */
const SPINES = ['#4cc9f0', '#ff6b8b', '#3ddc97', '#ffc857', '#7c5cff'];
/** Chip colours, bottom to top. */
const CHIP_COLOURS = ['#ff6b8b', '#fbf9ff', '#4cc9f0', '#ffc857', '#3ddc97', '#7c5cff'];
/** Where the lamp hangs, and where its shade is (scene units). */
const LAMP = { x: 118, shade: 24, top: -40 };
const BEAM_H = 104;
const MOTES = 18;
const PUFF = 10;
const SPARKS = 16;
/** Canvas pixels per scene unit on the felt and on cards. */
const PX = 4;
const DOWN = new Vector3(0, -1, 0);

/** The felt: a deep tone of the accent, a printed line round the edge and a few speckles. */
function feltTexture(track: Track, accent: Color) {
  const w = FELT.w * PX;
  const h = FELT.d * PX;
  const base = accent.clone().lerp(INK, 0.62);
  return canvasTexture(track, w, h, (g) => {
    g.fillStyle = `#${base.getHexString()}`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = hash(i) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      g.fillRect(hash(i + 3) * w, hash(i + 7) * h, 2, 2);
    }
    g.strokeStyle = `#${accent.clone().lerp(PAPER, 0.35).getHexString()}`;
    g.globalAlpha = 0.45;
    g.lineWidth = 0.6 * PX;
    g.beginPath();
    g.roundRect(3 * PX, 3 * PX, w - 6 * PX, h - 6 * PX, 8 * PX);
    g.stroke();
    // A gentle arc across the middle, like the printed line on a dealer's table.
    g.beginPath();
    g.moveTo(w * 0.36, h - 3 * PX);
    g.quadraticCurveTo(w * 0.46, h * 0.25, w * 0.6, h - 3 * PX);
    g.stroke();
    g.globalAlpha = 1;
  }).tex;
}

/** A card's face: paper, the user's page (or ruled lines), and a coloured spine down the left. */
function faceTexture(track: Track, url: string | undefined, spine: string) {
  const w = CARD_3D.w * PX * 2;
  const h = CARD_3D.h * PX * 2;
  const inset = { x: 10, y: 8, w: w - 16, h: h - 16 };
  const made = canvasTexture(track, w, h, (g) => {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6cfe8';
    for (let l = 0; l < 7; l++)
      g.fillRect(inset.x + 4, inset.y + 10 + l * 18, l === 6 ? 40 : inset.w - 10, 6);
    g.fillStyle = spine;
    g.fillRect(0, 0, 6, h);
  });
  if (url && made.g) {
    const g = made.g;
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || inset.w;
      const ih = img.naturalHeight || inset.h;
      const scale = Math.max(inset.w / iw, inset.h / ih);
      g.save();
      g.beginPath();
      g.rect(inset.x, inset.y, inset.w, inset.h);
      g.clip();
      g.drawImage(img, inset.x + (inset.w - iw * scale) / 2, inset.y, iw * scale, ih * scale);
      g.restore();
      made.tex.needsUpdate = true;
    };
    img.src = url;
  }
  return made.tex;
}

/** The backs all cards share: a lattice in the accent inside a white border. */
function backTexture(track: Track, accent: Color) {
  const w = CARD_3D.w * PX * 2;
  const h = CARD_3D.h * PX * 2;
  return canvasTexture(track, w, h, (g) => {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = `#${accent.clone().lerp(INK, 0.25).getHexString()}`;
    g.beginPath();
    g.roundRect(7, 7, w - 14, h - 14, 6);
    g.fill();
    g.strokeStyle = `#${accent.clone().lerp(PAPER, 0.45).getHexString()}`;
    g.lineWidth = 2;
    g.save();
    g.beginPath();
    g.rect(10, 10, w - 20, h - 20);
    g.clip();
    for (let d = -h; d < w + h; d += 14) {
      g.beginPath();
      g.moveTo(d, 0);
      g.lineTo(d + h, h);
      g.moveTo(d + h, 0);
      g.lineTo(d, h);
      g.stroke();
    }
    g.restore();
    // A small folded-paper diamond in the middle.
    g.fillStyle = '#fbf9ff';
    g.beginPath();
    g.moveTo(w / 2, h / 2 - 16);
    g.lineTo(w / 2 + 11, h / 2);
    g.lineTo(w / 2, h / 2 + 16);
    g.lineTo(w / 2 - 11, h / 2);
    g.closePath();
    g.fill();
  }).tex;
}

/** The placard's number, redrawn when the pile count changes. */
function numberTexture(track: Track, accent: Color) {
  const made = canvasTexture(track, 64, 48, () => {});
  let shown = -1;
  return {
    tex: made.tex,
    show(n: number) {
      const g = made.g;
      if (!g || n === shown) return;
      shown = n;
      g.fillStyle = '#fbf9ff';
      g.fillRect(0, 0, 64, 48);
      g.fillStyle = `#${accent.getHexString()}`;
      g.fillRect(0, 0, 64, 6);
      g.fillStyle = '#1b1633';
      g.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), 32, 28);
      made.tex.needsUpdate = true;
    },
  };
}

/**
 * A telescopic croupier's rake, held by its handle and pointing down out of
 * the paw like every prop (see pip3d/tools). `setLength` draws the inner
 * pole out (model units, handle to head); the head is a flat bar across the
 * pole's end whose long side lies along the tool's x and whose height runs
 * along its z, so turning the tool about its pole stands the bar on the felt.
 */
function buildRake(accent: Color, track: Track) {
  const flat = (color: Color | string, extra = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...extra }));
  const wood = flat('#b98a55');
  const dark = flat('#7a5a36');
  const band = flat(accent.clone().lerp(INK, 0.15));
  const group = new Group();
  group.name = 'rake';
  const handle = new Mesh(track(new CylinderGeometry(1.1, 1.1, 5, 6)), dark);
  handle.position.y = 0.4;
  const knob = new Mesh(track(new SphereGeometry(1.3, 8, 6)), dark);
  knob.position.y = 3.2;
  const outerLong = RAKE_MIN / S - 6;
  const outer = new Mesh(track(new CylinderGeometry(0.75, 0.75, outerLong, 6)), wood);
  outer.position.y = -2 - outerLong / 2;
  const ferrule = new Mesh(track(new CylinderGeometry(1, 1, 1.1, 6)), band);
  ferrule.position.y = -2 - outerLong;
  const innerGeo = track(new CylinderGeometry(0.5, 0.5, 1, 6));
  innerGeo.translate(0, -0.5, 0);
  const inner = new Mesh(innerGeo, wood);
  inner.position.y = -2 - outerLong + 1;
  const head = new Group();
  const bar = new Mesh(track(new BoxGeometry(9, 0.7, 1.7)), dark);
  const stripe = new Mesh(track(new BoxGeometry(9.1, 0.75, 0.5)), band);
  stripe.position.z = 0.5;
  head.add(bar, stripe);
  group.add(handle, knob, outer, ferrule, inner, head);
  const tip = new Object3D();
  tip.name = 'rake-head';
  group.add(tip);
  const tool: Tool = { group, tip };
  const setLength = (long: number) => {
    head.position.y = -long;
    tip.position.y = -long;
    inner.scale.y = Math.max(0.1, long + inner.position.y);
  };
  setLength(RAKE_MAX / S);
  return { tool, setLength };
}

/** A see-through dealer's visor round Pip's head, and striped garters on its upper arms. */
function dressDealer(fox: Fox, accent: Color, track: Track) {
  const shade = track(
    new MeshStandardMaterial({
      color: accent.clone().lerp(new Color('#3ddc97'), 0.5),
      transparent: true,
      opacity: 0.82,
      roughness: 0.3,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  const trim = track(new MeshStandardMaterial({ color: INK, roughness: 0.5 }));
  const visor = new Group();
  visor.name = 'visor';
  const ring = new Mesh(track(new TorusGeometry(9.4, 0.7, 4, 18)), trim);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1, 0.85, 1);
  const brimGeo = track(new CylinderGeometry(11.5, 11.5, 0.5, 18, 1, false, -Math.PI / 2, Math.PI));
  const brim = new Mesh(brimGeo, shade);
  brim.scale.set(1, 1, 0.95);
  brim.position.set(0, -0.6, 1.6);
  brim.rotation.x = 0.22;
  brim.renderOrder = 3;
  visor.add(ring, brim);
  visor.position.set(0, 27.2, 0.2);
  fox.head.add(visor);
  const garter = track(
    new MeshStandardMaterial({ color: '#ff6b8b', roughness: 0.5, flatShading: true }),
  );
  for (const arm of [fox.armL, fox.armR]) {
    const g = new Mesh(track(new TorusGeometry(2.6, 0.55, 4, 10)), garter);
    g.rotation.x = Math.PI / 2;
    g.position.y = -3.4;
    arm.add(g);
  }
  return visor;
}

/** Builds the Organize scene's 3D cast and returns its per-frame update. */
export function cardsPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const n = dealCount(ctx.slices);
  const flat = (color: Color | string, extra = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra }));

  // The floor, and the table's apron hanging straight down from the felt's front edge.
  const floorY = 174;
  const floor = new Mesh(track(new BoxGeometry(280, 4, 70)), flat('#4b4466'));
  floor.position.set(160, -(floorY + 2), -14);
  ctx.scene.add(floor);
  const front = onFelt(0, FELT.d / 2, 0);
  const apronH = floorY - front.y;
  const woodDark = flat('#6e4f3a');
  const woodLight = flat('#a07c49');
  const apron = new Mesh(track(new BoxGeometry(FELT.w - 4, apronH, 2)), woodDark);
  apron.position.set(FELT.cx, -(front.y + apronH / 2), front.z - 2);
  const kick = new Mesh(track(new BoxGeometry(FELT.w - 2, 2.4, 3)), woodLight);
  kick.position.set(FELT.cx, -(floorY - 1.2), front.z - 1.5);
  ctx.scene.add(apron, kick);

  // The felt top, tilted toward the viewer; everything that lies on it is its child.
  const felt = new Group();
  felt.name = 'felt';
  felt.position.set(FELT.cx, -FELT.y, 0);
  felt.rotation.x = FELT.tilt;
  ctx.scene.add(felt);
  const top = new Mesh(track(new BoxGeometry(FELT.w, 2, FELT.d)), [
    woodDark,
    woodDark,
    track(new MeshStandardMaterial({ map: feltTexture(track, ctx.accent), roughness: 0.95 })),
    woodDark,
    woodDark,
    woodDark,
  ]);
  top.position.y = -1;
  felt.add(top);
  // A padded wooden rail round the edge.
  const railFront = new Mesh(track(new CylinderGeometry(2.2, 2.2, FELT.w + 4, 8)), woodLight);
  railFront.rotation.z = Math.PI / 2;
  railFront.position.set(0, 0.4, FELT.d / 2 + 1.2);
  const railBack = railFront.clone();
  railBack.position.z = -FELT.d / 2 - 1.2;
  felt.add(railFront, railBack);
  for (const s of [-1, 1]) {
    const side = new Mesh(track(new CylinderGeometry(2.2, 2.2, FELT.d + 2.4, 8)), woodLight);
    side.rotation.x = Math.PI / 2;
    side.position.set(s * (FELT.w / 2 + 1.2), 0.4, 0);
    felt.add(side);
  }

  // The printed mark under the pile; it lights up in the finale.
  const markMat = track(
    new MeshStandardMaterial({
      color: ctx.accent.clone().lerp(PAPER, 0.4),
      emissive: new Color('#000000'),
      roughness: 0.6,
    }),
  );
  const mark = new Group();
  mark.name = 'pile-mark';
  const mw = CARD_3D.w + 5;
  const mh = CARD_3D.h + 5;
  for (const [w, d, x, z] of [
    [mw, 0.7, 0, -mh / 2],
    [mw, 0.7, 0, mh / 2],
    [0.7, mh, -mw / 2, 0],
    [0.7, mh, mw / 2, 0],
  ] as const) {
    const line = new Mesh(track(new BoxGeometry(w, 0.1, d)), markMat);
    line.position.set(x, 0.06, z);
    mark.add(line);
  }
  mark.position.set(PILE.x, 0, PILE.z);
  felt.add(mark);

  // The cards: a thin box with the page on its face and the shared back underneath.
  const cardGeo = track(new BoxGeometry(CARD_3D.w, CARD_3D.h, CARD_3D.t));
  const edge = flat('#e9e4f6');
  const back = track(
    new MeshStandardMaterial({ map: backTexture(track, ctx.accent), roughness: 0.7 }),
  );
  const cards = Array.from({ length: n }, (_, i) => {
    const thumb = ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined;
    const face = track(
      new MeshStandardMaterial({
        map: faceTexture(track, thumb, SPINES[i % SPINES.length] ?? '#4cc9f0'),
        roughness: 0.7,
      }),
    );
    const mesh = new Mesh(cardGeo, [edge, edge, edge, edge, face, back as Material]);
    const group = new Group();
    group.name = `card-${i}`;
    group.rotation.order = 'YXZ';
    group.add(mesh);
    felt.add(group);
    return { group, landedAt: -1 };
  });

  // The placard that counts the pile, and the chips that stack up with it.
  const number = numberTexture(track, ctx.accent);
  const placard = new Group();
  placard.name = 'placard';
  const card = new Mesh(
    track(new PlaneGeometry(9, 7)),
    track(new MeshStandardMaterial({ map: number.tex, roughness: 0.6, side: DoubleSide })),
  );
  card.position.y = 3.5;
  const stand = new Mesh(track(new BoxGeometry(9, 0.6, 3)), woodLight);
  stand.position.set(0, 0.3, -1.4);
  placard.add(card, stand);
  // Stand the placard up straight in the world, not along the leaning felt.
  placard.rotation.x = -FELT.tilt;
  placard.position.set(PLACARD.x, 0, PLACARD.z);
  felt.add(placard);
  const chipGeo = track(new CylinderGeometry(3.6, 3.6, CHIPS.h, 14));
  const chips = Array.from({ length: n }, (_, j) => {
    const mesh = new Mesh(
      chipGeo,
      flat(CHIP_COLOURS[j % CHIP_COLOURS.length] ?? '#ff6b8b', { roughness: 0.45 }),
    );
    mesh.name = `chip-${j}`;
    mesh.visible = false;
    felt.add(mesh);
    return { mesh, born: -1 };
  });

  // The paper band that wraps the pile in the finale.
  const bandMat = flat(ctx.accent.clone().lerp(PAPER, 0.15));
  const band = new Mesh(track(new BoxGeometry(3.6, 1, CARD_3D.h + 0.8)), bandMat);
  band.name = 'pile-band';
  band.visible = false;
  felt.add(band);

  // The lamp over the table, its light cone, and dust drifting in the beam.
  const lamp = new Group();
  lamp.name = 'lamp';
  lamp.position.set(LAMP.x, -LAMP.top, 0);
  ctx.scene.add(lamp);
  const cordLong = LAMP.shade - LAMP.top;
  const cord = new Mesh(track(new CylinderGeometry(0.35, 0.35, cordLong, 4)), flat(INK));
  cord.position.y = -cordLong / 2;
  const shadeMat = flat(ctx.accent.clone().lerp(INK, 0.45), { side: DoubleSide });
  const shadeMesh = new Mesh(track(new ConeGeometry(13, 8, 14, 1, true)), shadeMat);
  shadeMesh.position.y = -cordLong - 3;
  const bulbMat = track(new MeshBasicMaterial({ color: '#fff1c9' }));
  const bulb = new Mesh(track(new SphereGeometry(3, 10, 8)), bulbMat);
  bulb.position.y = -cordLong - 6.5;
  const beamMat = track(
    new MeshBasicMaterial({
      color: '#ffe7b0',
      transparent: true,
      opacity: 0.07,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const beam = new Mesh(track(new ConeGeometry(48, BEAM_H, 24, 1, true)), beamMat);
  beam.position.y = -cordLong - 6 - BEAM_H / 2;
  beam.renderOrder = 5;
  const glow = new PointLight('#ffe2a8', 1.6, 140, 1.2);
  glow.position.y = -cordLong - 8;
  lamp.add(cord, shadeMesh, bulb, beam, glow);
  const motes = buildPoints(MOTES, 1.6, new Color('#fff4d6'), track, true);
  ctx.scene.add(motes.points);

  // A puff of felt dust where each card lands, and the finale's sparkles.
  const puff = buildPoints(PUFF, 1.8, ctx.accent.clone().lerp(PAPER, 0.6), track, false);
  puff.mat.blending = NormalBlending;
  puff.points.visible = false;
  felt.add(puff.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  // Pip behind the table, dressed as a dealer, with the rake in its right paw.
  const fox: Fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripR.name = 'pip-paw-R';
  fox.gripL.name = 'pip-paw-L';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  dressDealer(fox, ctx.accent, track);
  const rake = buildRake(ctx.accent, track);
  fox.gripR.add(rake.tool.group);

  const target = new Vector3();
  const shoulder = new Vector3();
  const tmp = new Vector3();
  const facing = new Vector3();
  const turnQ = new Quaternion();
  const feltUp = new Vector3(0, Math.cos(FELT.tilt), Math.sin(FELT.tilt));
  let turn = 0;
  let finaleFor = -1;
  let from: ArmPose | null = null;
  let lastLanded = 0;
  let flipFor = 1;
  let puffFor = 9;

  /** Puts a card at a felt pose: position, twist about the felt's normal, tilt about its width. */
  const place = (g: Group, x: number, z: number, lift: number, yaw: number, tilt: number) => {
    g.position.set(x, lift, z);
    g.rotation.set(tilt, yaw, 0);
  };
  const fromScene = (pt: { x: number; y: number; z: number }) => world(pt.x, pt.y, pt.z, target);

  return {
    update(progress, t, dt) {
      const p = safe(progress);
      const finale = p >= 1;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = dealFinale(Math.max(0, finaleFor));
      if (!finale) from = null;
      const deal = activeDeal(p, n);
      const landed = landedAt(p, n);

      // Pip turns a little toward whatever it is working on.
      const focusX = finale
        ? FELT.cx + PILE.x
        : deal && (deal.step === 'rake' || deal.step === 'pull')
          ? FELT.cx + rakeAt(p, n).x
          : deal && deal.step === 'fly'
            ? FELT.cx + PILE.x
            : DEAL_PIP.x - 8;
      const turnGoal = Math.max(-0.35, Math.min(0.35, ((focusX - DEAL_PIP.x) / 90) * 0.4));
      turn = follow(turn, finale ? 0.15 * (1 - beats.cheer) : turnGoal, 5, dt);
      fox.root.position.copy(world(DEAL_PIP.x, DEAL_PIP.y - beats.hop * 7, DEAL_PIP.z));
      fox.root.rotation.y = turn;
      aliveness(fox, t, 0, 0);
      fox.body.rotation.x = finale ? 0.12 * (1 - beats.cheer) : 0.14;
      fox.root.updateMatrixWorld(true);
      if (finale && !from) from = snapshot(fox);

      // Left paw: hovers by the pick spot, pinches the card, shows it, flicks it.
      const pawPlan = finale ? pawAt(0, n) : pawAt(p, n);
      tmp.copy(fromScene(pawPlan));
      fox.body.worldToLocal(tmp);
      holdAt(fox, 'L', tmp, DOWN);
      fox.root.updateMatrixWorld(true);

      // Right paw: the rake out over the spread, dragging a card in; laid down in the finale.
      fox.armR.getWorldPosition(shoulder);
      const head = finale ? null : rakeAt(p, n);
      if (finale) {
        const restAt = rakeAt(0, n);
        const k = beats.park;
        const pt = onFelt(
          restAt.x + (RAKE_PARK.x - restAt.x) * k,
          restAt.z + (RAKE_PARK.z - restAt.z) * k,
          restAt.lift + (RAKE_PARK.lift - restAt.lift) * k + 0.9,
        );
        fromScene(pt);
      } else if (head) {
        fromScene(onFelt(head.x, head.z, head.lift + 0.9));
      }
      const grip = grabberGrip(
        shoulder,
        target,
        rakeLength(shoulder.distanceTo(target)),
        ARM_REACH,
      );
      rake.setLength(grip.long / S);
      rake.tool.group.rotation.y = 0;
      reachWithTip(fox, 'R', rake.tool, target, grip.aim);
      // Twist the rake about its pole so its bar stands up on the felt.
      fox.gripR.getWorldQuaternion(turnQ).invert();
      facing.copy(feltUp).applyQuaternion(turnQ);
      rake.tool.group.rotation.y = Math.atan2(facing.x, facing.z);

      if (finale && from) {
        const work = snapshot(fox);
        if (finaleFor < 0.25) mixPose(fox, from, work, finaleFor / 0.25);
        if (beats.cheer > 0) {
          const now = snapshot(fox);
          cheer(fox, t);
          fox.gripR.quaternion.identity();
          fox.gripL.quaternion.identity();
          mixPose(fox, now, snapshot(fox), beats.cheer);
        }
      }
      fox.root.updateMatrixWorld(true);

      // Pip watches the rake, the card in its paw, then the card in flight; beams at the end.
      let look = { x: DEAL_PIP.x - 10, y: 128 };
      if (deal) {
        if (deal.step === 'rake' || deal.step === 'pull') {
          const h = onFelt(rakeAt(p, n).x, rakeAt(p, n).z);
          look = { x: h.x, y: h.y };
        } else if (deal.step === 'fly') {
          const f = flightAt(deal.k, deal.i);
          const pt = onFelt(f.x, f.z, f.lift);
          look = { x: pt.x, y: pt.y };
        } else look = { x: pawPlan.x, y: pawPlan.y - 4 };
      }
      if (!finale || beats.cheer === 0) {
        const lx = finale ? FELT.cx + PILE.x : look.x;
        const ly = finale ? 136 : look.y;
        fox.head.rotation.set(
          Math.max(-0.35, Math.min(0.45, (ly - 100) / 70)),
          Math.max(-0.7, Math.min(0.7, (lx - DEAL_PIP.x) / 80)) - turn * 0.5,
          Math.sin(t * 2) * 0.03,
        );
      } else fox.head.rotation.set(-0.12, -0.1, Math.sin(t * 6) * 0.08);
      const perk = deal?.step === 'show' ? 0.18 : finale ? 0.2 * beats.cheer : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // The cards: in the spread, raked in, in the paw, in flight, or on the pile.
      cards.forEach((c, i) => {
        const d = dealAt(p, i, n);
        if (d.step === 'pile' || finale) {
          const spot = pileSpot(i);
          const twist = pileTwist(i) * (1 - beats.square);
          place(
            c.group,
            spot.x * (1 - beats.square) + PILE.x * beats.square,
            spot.z,
            spot.lift,
            twist,
            tiltOf(1),
          );
          return;
        }
        if (d.step === 'fly') {
          const f = flightAt(d.k, i);
          place(c.group, f.x, f.z, f.lift, f.yaw, tiltOf(1));
          return;
        }
        const held =
          d.step === 'lift' ||
          d.step === 'show' ||
          d.step === 'wind' ||
          (d.step === 'pick' && d.k >= 0.8);
        if (held) {
          const { over } = flipAt(p, i, n);
          const h = heldCard(pawAt(p, n), over);
          place(c.group, h.x, h.z, h.lift, 0, h.tilt);
          return;
        }
        const m = messCard(p, i, n);
        place(c.group, m.x, m.z, m.lift, m.yaw, tiltOf(0));
      });

      // A puff where a card lands; the placard flips to the new count and a chip drops on.
      if (landed !== lastLanded) {
        if (landed > lastLanded) puffFor = 0;
        flipFor = 0;
        lastLanded = landed;
      }
      puffFor += dt;
      flipFor += dt;
      const fk = Math.min(1, flipFor / 0.3);
      number.show(fk < 0.5 ? Math.max(0, landed - 1) : landed);
      card.scale.y = Math.max(0.05, Math.abs(Math.cos(fk * Math.PI)));
      placard.visible = landed > 0;
      chips.forEach((chip, j) => {
        const on = landed > j;
        if (!on) {
          chip.born = -1;
          chip.mesh.visible = false;
          return;
        }
        if (chip.born < 0) chip.born = t;
        const k = Math.min(1, (t - chip.born) / 0.35);
        const bounce = k < 1 ? (1 - k) * 14 + Math.sin(k * Math.PI) * 2 : 0;
        chip.mesh.visible = true;
        chip.mesh.position.set(
          CHIPS.x + (hash(j) - 0.5) * 0.8,
          CHIPS.h / 2 + j * CHIPS.h + bounce,
          CHIPS.z + (hash(j + 9) - 0.5) * 0.8,
        );
      });
      puff.points.visible = puffFor < 0.45 && landed > 0;
      if (puff.points.visible) {
        const spot = pileSpot(Math.max(0, landed - 1));
        for (let i = 0; i < PUFF; i++) {
          const a = (i / PUFF) * Math.PI * 2;
          const r = 6 + puffFor * 26;
          puff.set(
            i,
            spot.x + Math.cos(a) * r * 1.2,
            spot.lift + 1 + puffFor * 6 * hash(i),
            spot.z + Math.sin(a) * r * 0.8,
          );
        }
        puff.mat.opacity = 0.7 * (1 - puffFor / 0.45);
        puff.done();
      }

      // Finale: the band wraps the squared pile and the mark under it lights up.
      band.visible = finale && beats.band > 0;
      if (band.visible) {
        const stack = pileSpot(n - 1).lift;
        band.scale.set(1, stack + 0.6, Math.max(0.05, beats.band));
        band.position.set(PILE.x, (stack + 0.6) / 2, PILE.z);
      }
      const lit = finale ? beats.square : 0;
      markMat.emissive.copy(ctx.accent).multiplyScalar(0.8 * lit);

      // The lamp sways a touch; dust drifts down through its light.
      lamp.rotation.z = Math.sin(t * 0.9) * 0.025;
      glow.intensity = 1.6 + Math.sin(t * 7.3) * 0.04;
      for (let i = 0; i < MOTES; i++) {
        const k = (t * 0.05 + hash(i)) % 1;
        const y = LAMP.shade + 10 + k * 90;
        const spread = 6 + k * 36;
        motes.set(
          i,
          LAMP.x + (hash(i + 30) - 0.5) * spread * 2 + Math.sin(t * 0.7 + i) * 2,
          -y,
          (hash(i + 50) - 0.5) * 24,
        );
      }
      motes.mat.opacity = 0.55;
      motes.done();

      sparks.points.visible = finale && finaleFor > 0.4;
      if (sparks.points.visible) {
        const age = finaleFor - 0.4;
        const c = onFelt(PILE.x, PILE.z, 6);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 40) * Math.PI * 2;
          const r = 6 + Math.min(1, age * 1.5) * (12 + hash(i + 60) * 12);
          const rise = ((age * 0.45 + hash(i + 80)) % 1) * 10;
          sparks.set(i, c.x + Math.cos(a) * r, -c.y + Math.sin(a) * r * 0.7 + rise, c.z + 8);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - age * 0.4);
        sparks.done();
      }
    },
  };
}
