/*
 * QR scene in 3D. Pip stands on a striped play rug next to a low toy table,
 * a wicker basket of blocks hooked on its left arm. For each block Pip dips
 * its right paw into the basket, winds up and tosses: the block tumbles
 * through the air, grows to full size and thumps into its slot in a 5 x 5
 * wall with a squash, a bounce and a puff of paper dust. Every block wears
 * its own piece of the real code on its face, so the wall becomes the code
 * row by row, the bottom row first. Then Pip sets the basket down, holds up
 * a phone and its beam sweeps the wall from the top while the screen fills
 * in the code it reads. Finale: a tick on the phone, the blocks close up,
 * lose their toy colours and hop in a wave, the user's logo presses into
 * the middle, and Pip cheers. The numbers live in blocksPlan.ts.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  TorusGeometry,
  Vector3,
} from 'three';
import { makeGrid } from '../../../../lib/qr/code';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { cheer, mixPose, snapshot } from '../../../pip3d/moves';
import { holdAt } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type BlockCode, type Pilot, type PilotContext } from './pilot';
import {
  BLOCKS_FLOOR,
  BLOCKS_SCALE as S,
  BLOCKS_TURN,
  BLOCKS_X,
  BLOCKS_Z,
  CELL,
  GAP,
  N,
  RELEASE,
  SIDE,
  TABLE_Y,
  WALL,
  blockAt,
  blockState,
  blocksFinale,
  blocksPlan,
  laidAt,
  pieces,
  slot,
  sweptAt,
  tossAt,
  tumble,
  type Pt3,
} from './blocksPlan';

/** Canvas pixels on a block's face. */
const FACE_PX = 96;
/** A block in the paw is drawn this much smaller; it grows to full size in the air. */
const IN_PAW = 0.5;
const PUFF = 12;
const SPARKS = 16;
const TONES = ['#3ddc97', '#4cc9f0', '#ffc857', '#ff6b8b', '#7c5cff'];
const DOWN = new Vector3(0, -1, 0);
/** Right paw spots for the toss, in the body's space: wound up behind the head, snapped forward, followed through. */
const WIND = new Vector3(8, 31, -5);
const FORWARD = new Vector3(13, 26, 9);
const FOLLOW = new Vector3(12, 17, 11);
/** Left paw: the basket's handle, held out by the chest. */
const BASKET_AT = new Vector3(-7, 15, 10);
/** Right paw holding the phone up toward the wall. */
const PHONE_AT = new Vector3(11, 25, 10);
/** Where the basket is set down for the scan. */
const BASKET_DOWN = { x: 82, z: 40 };

const hex = (c: Color) => `#${c.getHexString()}`;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** The code as a grid, from what the tool passed or a sample. */
function gridOf(code: BlockCode | undefined) {
  if (code && code.size > 0 && code.bits.length >= code.size * code.size) {
    const { size, bits } = code;
    return { size, dark: (r: number, c: number) => bits[r * size + c] === '1' };
  }
  return makeGrid('https://example.com', 'M') ?? { size: 0, dark: () => false };
}

/** A striped play rug under Pip and the table. */
function buildRug(ctx: PilotContext) {
  const { tex } = canvasTexture(ctx.track, 128, 128, (g) => {
    const base = ctx.accent.clone().lerp(new Color('#f4f1ff'), 0.72);
    g.fillStyle = hex(base);
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = hex(ctx.accent.clone().lerp(new Color('#f4f1ff'), 0.45));
    for (let i = 0; i < 8; i += 2) g.fillRect(0, i * 16, 128, 16);
  });
  const rug = new Mesh(
    ctx.track(new CylinderGeometry(1, 1, 1.2, 32)),
    ctx.track(new MeshStandardMaterial({ map: tex, roughness: 0.95 })),
  );
  rug.scale.set(120, 1, 30);
  rug.position.copy(world(176, BLOCKS_FLOOR + 0.6, 10));
  rug.name = 'play-rug';
  return rug;
}

/** The low toy table the wall stands on, with a dashed outline of the code behind it. */
function buildTable(track: Track) {
  const table = new Group();
  table.name = 'toy-table';
  const wood = track(
    new MeshStandardMaterial({ color: '#6c6590', roughness: 0.75, flatShading: true }),
  );
  const dark = track(
    new MeshStandardMaterial({ color: '#4b4466', roughness: 0.85, flatShading: true }),
  );
  const top = new Mesh(track(new BoxGeometry(130, 6, 34)), wood);
  top.position.copy(world(231, WALL.y + SIDE + 3, 0));
  const edge = new Mesh(track(new BoxGeometry(130, 2, 1)), dark);
  edge.position.copy(world(231, WALL.y + SIDE + 5, 17.2));
  table.add(top, edge);
  [170, 292].forEach((x) =>
    [-13, 13].forEach((z) => {
      const leg = new Mesh(track(new BoxGeometry(4, BLOCKS_FLOOR - TABLE_Y, 4)), dark);
      leg.position.copy(world(x, (BLOCKS_FLOOR + TABLE_Y) / 2, z));
      table.add(leg);
    }),
  );
  // The outline of what is being built, faint on a card behind the wall.
  const { tex } = canvasTexture(track, 128, 128, (g) => {
    g.strokeStyle = 'rgba(163,163,194,0.9)';
    g.lineWidth = 3;
    g.setLineDash([8, 9]);
    g.strokeRect(3, 3, 122, 122);
  });
  const outline = new Mesh(
    track(new PlaneGeometry(SIDE + 4, SIDE + 4)),
    track(new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })),
  );
  outline.position.copy(world(WALL.x + SIDE / 2, WALL.y + SIDE / 2, -CELL / 2 - 0.5));
  outline.name = 'wall-outline';
  table.add(outline);
  // Two spare blocks on the floor by the table.
  [
    [284, 34, 0.3, 3],
    [270, 40, -0.4, 1],
  ].forEach(([x = 0, z = 0, r = 0, tone = 0]) => {
    const spare = new Mesh(
      track(new BoxGeometry(11, 11, 11)),
      track(
        new MeshStandardMaterial({
          color: TONES[tone] ?? '#fff',
          roughness: 0.6,
          flatShading: true,
        }),
      ),
    );
    spare.position.copy(world(x, BLOCKS_FLOOR - 5.5, z));
    spare.rotation.y = r;
    table.add(spare);
  });
  return table;
}

/** A block: a cube in a toy colour with its piece of the code on the front face. */
function buildBlock(
  ctx: PilotContext,
  grid: { size: number; dark: (r: number, c: number) => boolean },
  row: number,
  col: number,
  ink: string,
  paper: string,
) {
  const { track } = ctx;
  const tone = TONES[(row * 2 + col) % TONES.length] ?? '#3ddc97';
  const toneColor = new Color(tone);
  const paperColor = new Color(paper);
  const { tex, g } = canvasTexture(track, FACE_PX, FACE_PX, () => {});
  const bits = pieces(grid.size, grid.dark, row, col);
  let drawn = -1;
  /** Draws the face; `rim` is how much of the toy colour still frames it (1 to 0). */
  const paint = (rim: number) => {
    const key = Math.round(rim * 10);
    if (!g || key === drawn) return;
    drawn = key;
    g.fillStyle = paper;
    g.fillRect(0, 0, FACE_PX, FACE_PX);
    g.fillStyle = ink;
    for (const q of bits) {
      g.fillRect(
        Math.floor(q.x * FACE_PX),
        Math.floor(q.y * FACE_PX),
        Math.ceil(q.w * FACE_PX + 0.5),
        Math.ceil(q.h * FACE_PX + 0.5),
      );
    }
    if (key > 0) {
      g.globalAlpha = key / 10;
      g.strokeStyle = tone;
      g.lineWidth = 8;
      g.strokeRect(4, 4, FACE_PX - 8, FACE_PX - 8);
      g.globalAlpha = 1;
    }
    tex.needsUpdate = true;
  };
  paint(1);
  const sideMat = track(
    new MeshStandardMaterial({ color: tone, roughness: 0.55, flatShading: true }),
  );
  const face = track(new MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  const s = CELL - GAP;
  const mesh = new Mesh(track(new BoxGeometry(s, s, s)), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    face,
    sideMat,
  ]);
  mesh.name = `qr-block-${row}-${col}`;
  return {
    mesh,
    /** Fades the toy colour toward the code's paper, 0 to 1. */
    melt(k: number) {
      paint(1 - k);
      sideMat.color.copy(toneColor).lerp(paperColor, k);
    },
  };
}

/** A wicker basket held by its handle, with a few little blocks peeking out. */
function buildBasket(track: Track) {
  const group = new Group();
  group.name = 'block-basket';
  const wicker = track(
    new MeshStandardMaterial({ color: '#c98f4a', roughness: 0.85, flatShading: true }),
  );
  const body = new Mesh(track(new CylinderGeometry(4.4, 3.4, 4.2, 9, 1, true)), wicker);
  body.position.y = -7;
  const floor = new Mesh(track(new CylinderGeometry(3.4, 3.4, 0.4, 9)), wicker);
  floor.position.y = -9;
  const rim = new Mesh(track(new TorusGeometry(4.4, 0.45, 5, 12)), wicker);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -4.9;
  const handle = new Mesh(track(new TorusGeometry(4.2, 0.35, 5, 12, Math.PI)), wicker);
  handle.position.y = -4.9;
  handle.scale.y = 1.15;
  // Weave bands around the side.
  const band = track(new MeshStandardMaterial({ color: '#a8743c', roughness: 0.9 }));
  [-6.2, -7.9].forEach((y, i) => {
    const b = new Mesh(track(new TorusGeometry(4.05 - i * 0.4, 0.22, 4, 12)), band);
    b.rotation.x = Math.PI / 2;
    b.position.y = y;
    group.add(b);
  });
  group.add(body, floor, rim, handle);
  const minis = TONES.map((tone, i) => {
    const m = new Mesh(
      track(new BoxGeometry(2.4, 2.4, 2.4)),
      track(new MeshStandardMaterial({ color: tone, roughness: 0.6, flatShading: true })),
    );
    const a = (i / TONES.length) * Math.PI * 2;
    m.position.set(Math.cos(a) * 1.9, -5.2 + (i % 2) * 0.6, Math.sin(a) * 1.9);
    m.rotation.set(hash(i) * 0.8, hash(i + 4) * 1.4, 0.2);
    group.add(m);
    return m;
  });
  /** Where a block is lifted out, in the basket's space. */
  const mouth = new Object3D();
  mouth.position.y = -4;
  group.add(mouth);
  return { group, minis, mouth };
}

/** A phone held upright, its screen to the viewer, with a tip at the top edge where the beam starts. */
function buildPhone(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'scan-phone';
  const caseMat = track(
    new MeshStandardMaterial({ color: '#221c3d', roughness: 0.35, metalness: 0.3 }),
  );
  const body = new Mesh(track(new BoxGeometry(4.8, 8.4, 0.7)), caseMat);
  body.position.y = 4;
  const { tex, g } = canvasTexture(track, 72, 128, () => {});
  const screen = new Mesh(
    track(new PlaneGeometry(4.2, 7.4)),
    track(new MeshBasicMaterial({ map: tex })),
  );
  screen.position.set(0, 4, 0.36);
  const bump = new Mesh(
    track(new BoxGeometry(1.4, 1.4, 0.4)),
    track(new MeshStandardMaterial({ color: ctx.accent, roughness: 0.4 })),
  );
  bump.position.set(-1.2, 7, -0.5);
  const tip = new Object3D();
  tip.position.set(0, 8.4, 0);
  group.add(body, screen, bump, tip);
  let drawn = '';
  return {
    group,
    tip,
    /** Draws the screen: the viewfinder filling in the code down to `read` (0 to 1), or a tick (`tick` 0 to 1). */
    show(
      grid: { size: number; dark: (r: number, c: number) => boolean },
      read: number,
      tick: number,
    ) {
      const key = tick > 0 ? `t${Math.round(tick * 8)}` : `r${Math.round(read * 20)}`;
      if (!g || key === drawn) return;
      drawn = key;
      g.fillStyle = '#f5f5ff';
      g.fillRect(0, 0, 72, 128);
      if (tick > 0) {
        g.fillStyle = '#3ddc97';
        g.beginPath();
        g.arc(36, 64, 24, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#0b0b1a';
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        const k = Math.round(tick * 8) / 8;
        g.beginPath();
        g.moveTo(24, 65);
        const mid = { x: 33, y: 74 };
        const end = { x: 49, y: 55 };
        if (k < 0.4) g.lineTo(24 + (mid.x - 24) * (k / 0.4), 65 + (mid.y - 65) * (k / 0.4));
        else {
          g.lineTo(mid.x, mid.y);
          const e = (k - 0.4) / 0.6;
          g.lineTo(mid.x + (end.x - mid.x) * e, mid.y + (end.y - mid.y) * e);
        }
        g.stroke();
      } else {
        // The code as it is read, top down, inside viewfinder corners.
        const box = 46;
        const x0 = 13;
        const y0 = 41;
        if (grid.size > 0) {
          const m = box / grid.size;
          const rows = Math.round(read * 20) / 20;
          g.fillStyle = '#1b1633';
          for (let r = 0; r < grid.size * rows; r++)
            for (let c = 0; c < grid.size; c++)
              if (grid.dark(r, c)) g.fillRect(x0 + c * m, y0 + r * m, m + 0.4, m + 0.4);
        }
        g.strokeStyle = '#3b3358';
        g.lineWidth = 3;
        g.lineCap = 'round';
        const c = 9;
        [
          [x0 - 5, y0 - 5, 1, 1],
          [x0 + box + 5, y0 - 5, -1, 1],
          [x0 - 5, y0 + box + 5, 1, -1],
          [x0 + box + 5, y0 + box + 5, -1, -1],
        ].forEach(([x = 0, y = 0, sx = 1, sy = 1]) => {
          g.beginPath();
          g.moveTo(x, y + c * sy);
          g.lineTo(x, y);
          g.lineTo(x + c * sx, y);
          g.stroke();
        });
      }
      tex.needsUpdate = true;
    },
  };
}

/** The scan's beam: a thin fan from the phone to the line it reads, the line itself and the read part's tint. */
function buildBeam(ctx: PilotContext) {
  const { track } = ctx;
  const group = new Group();
  group.name = 'scan-beam';
  const pos = new Float32Array(9);
  const geo = track(new BufferGeometry());
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const fan = new Mesh(
    geo,
    track(
      new MeshBasicMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  fan.frustumCulled = false;
  const line = new Mesh(
    track(new BoxGeometry(SIDE + 8, 1.8, 1)),
    track(new MeshBasicMaterial({ color: ctx.accent })),
  );
  const tint = new Mesh(
    track(new PlaneGeometry(SIDE, 1)),
    track(
      new MeshBasicMaterial({
        color: ctx.accent,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    ),
  );
  group.add(fan, line, tint);
  const front = CELL / 2 + 0.8;
  return {
    group,
    set(from: Vector3, swept: number) {
      const y = -(WALL.y + swept * SIDE);
      pos.set([from.x, from.y, from.z, WALL.x - 2, y, front, WALL.x + SIDE + 2, y, front]);
      (geo.attributes.position as BufferAttribute).needsUpdate = true;
      geo.computeBoundingSphere();
      line.position.set(WALL.x + SIDE / 2, y, front + 0.4);
      tint.scale.y = Math.max(0.01, swept * SIDE);
      tint.position.set(WALL.x + SIDE / 2, -WALL.y - (swept * SIDE) / 2, front);
    },
  };
}

/** The user's logo on a paper square, pressed into the middle of the wall at the end. */
function buildLogo(ctx: PilotContext, url: string, paper: string) {
  const { tex, g } = canvasTexture(ctx.track, 128, 128, (c) => {
    c.fillStyle = paper;
    c.fillRect(0, 0, 128, 128);
  });
  const img = new Image();
  img.onload = () => {
    if (!g) return;
    g.drawImage(img, 6, 6, 116, 116);
    tex.needsUpdate = true;
  };
  img.src = url;
  const logo = new Mesh(
    ctx.track(new PlaneGeometry(22, 22)),
    ctx.track(new MeshBasicMaterial({ map: tex })),
  );
  logo.name = 'qr-logo';
  logo.position.copy(world(WALL.x + SIDE / 2, WALL.y + SIDE / 2, CELL / 2 + 0.6));
  return logo;
}

/** Turns body space into world space for one of Pip's paws, and back. */
const toWorld = (fox: Fox, p: Vector3, out = new Vector3()) => {
  fox.root.updateMatrixWorld(true);
  return fox.body.localToWorld(out.copy(p));
};

/** Builds the QR scene's 3D cast and returns its per-frame update. */
export function blocksPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const grid = gridOf(ctx.code);
  const ink = ctx.code?.ink ?? '#16142b';
  const paper = ctx.code?.paper ?? '#ffffff';

  ctx.scene.add(buildRug(ctx));
  ctx.scene.add(buildTable(track));

  const blocks = Array.from({ length: N * N }, (_, i) => {
    const { row, col } = blockAt(i);
    const b = buildBlock(ctx, grid, row, col, ink, paper);
    ctx.scene.add(b.mesh);
    return { ...b, row, col, home: slot(row, col) };
  });
  const logo = ctx.code?.logo ? buildLogo(ctx, ctx.code.logo, paper) : null;
  if (logo) {
    logo.visible = false;
    ctx.scene.add(logo);
  }

  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  fox.root.rotation.set(0.05, BLOCKS_TURN, 0);
  ctx.scene.add(fox.root);

  const basket = buildBasket(track);
  fox.gripL.add(basket.group);
  const phone = buildPhone(ctx);
  phone.group.visible = false;
  fox.gripR.add(phone.group);

  const beam = buildBeam(ctx);
  beam.group.visible = false;
  ctx.scene.add(beam.group);
  const glow = new PointLight(ctx.accent, 0, 120, 1.6);
  ctx.scene.add(glow);
  const puff = buildPoints(PUFF, 2.6, new Color('#f4f1ff'), track, false);
  puff.points.visible = false;
  ctx.scene.add(puff.points);
  const sparks = buildPoints(SPARKS, 5, new Color('#fff4c9'), track, true);
  sparks.points.visible = false;
  ctx.scene.add(sparks.points);

  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const paw = new Vector3();
  /** Where each block left the paw; replays and jumps back clear it. */
  const from: (Pt3 | null)[] = new Array<Pt3 | null>(N * N).fill(null);
  let x = BLOCKS_X;
  let walked = 0;
  let lastLaid = 0;
  let landAt = -10;
  let landSlot: Pt3 = slot(N - 1, 0);
  let scanFor = -1;
  let finaleFor = -1;
  let fullFor = -1;
  let down = false;
  const basketFrom = new Vector3();

  const pickUp = () => {
    if (!down) return;
    down = false;
    fox.gripL.add(basket.group);
    basket.group.position.set(0, 0, 0);
    basket.group.quaternion.identity();
    basket.group.scale.setScalar(1);
  };
  const setDown = () => {
    if (down) return;
    down = true;
    ctx.scene.attach(basket.group);
    basketFrom.copy(basket.group.position);
  };

  return {
    update(progress, t, dt) {
      const plan = blocksPlan(progress);
      const laid = laidAt(progress);
      const building = plan.step !== 'scan' && plan.step !== 'finale';
      const finale = plan.step === 'finale';
      scanFor = building ? -1 : scanFor < 0 ? 0 : scanFor + dt;
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      fullFor = laid >= N * N ? (fullFor < 0 ? 0 : fullFor + dt) : -1;
      const beats = blocksFinale(Math.max(0, finaleFor));

      // A new block in the wall: note the landing; a jump back forgets where blocks left from.
      if (laid < lastLaid) from.fill(null, laid);
      if (laid > lastLaid) {
        const { row, col } = blockAt(laid - 1);
        landAt = t;
        landSlot = slot(row, col);
      }
      lastLaid = laid;

      // Pip stays put on the rug, with a little hop in the finale.
      const before = x;
      x = follow(x, BLOCKS_X, 6, dt);
      walked += Math.abs(x - before);
      const hop = finale ? beats.hop * beats.cheer : 0;
      fox.root.position.copy(world(x, BLOCKS_FLOOR - hop * 6, BLOCKS_Z));
      aliveness(fox, t, walked, dt > 0 ? Math.abs(x - before) / dt : 0);
      fox.root.updateMatrixWorld(true);

      // Left paw: the basket by the chest while building; set down for the scan.
      if (building) {
        pickUp();
        holdAt(fox, 'L', BASKET_AT, DOWN);
      } else {
        setDown();
        holdAt(fox, 'L', tmp.set(-7, 12, 7), tmp2.set(0.2, -1, 0.3));
        const e = smooth(scanFor / 0.4);
        basket.group.position.lerpVectors(
          basketFrom,
          world(BASKET_DOWN.x, BLOCKS_FLOOR - 9.5 * S, BASKET_DOWN.z, tmp),
          e,
        );
        basket.group.position.y += Math.sin(e * Math.PI) * 6;
        basket.group.quaternion.identity();
        basket.group.scale.setScalar(S);
      }
      fox.root.updateMatrixWorld(true);

      // Right paw: dip into the basket, wind up, snap forward; or hold the phone up.
      if (building) {
        const mouth = basket.mouth.getWorldPosition(tmp2);
        const dip = fox.body.worldToLocal(mouth.clone());
        const k = plan.k;
        if (plan.step === 'pick') paw.lerpVectors(FOLLOW, dip, smooth(k / 0.7));
        else if (plan.step === 'wind') paw.lerpVectors(dip, WIND, smooth(k));
        else if (k < 0.25) paw.lerpVectors(WIND, FORWARD, smooth(k / 0.25));
        else paw.lerpVectors(FORWARD, FOLLOW, smooth((k - 0.25) / 0.75));
        holdAt(fox, 'R', paw, DOWN);
        phone.group.visible = false;
      } else {
        holdAt(fox, 'R', PHONE_AT, tmp.set(-0.12, -1, 0.1));
        phone.group.visible = true;
        phone.group.scale.setScalar(Math.max(0.01, smooth(scanFor / 0.25)));
      }

      if (finale && beats.cheer > 0) {
        const now = snapshot(fox);
        cheer(fox, t);
        mixPose(fox, now, snapshot(fox), beats.cheer);
      }
      fox.root.updateMatrixWorld(true);

      // The blocks: in the basket (hidden; the little ones stand for them), in the paw, flying, or in the wall.
      const grip = fox.gripR.getWorldPosition(new Vector3());
      let waiting = 0;
      let flying: Pt3 | null = null;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (!b) continue;
        const st = blockState(i, progress);
        const m = b.mesh;
        if (st.where === 'basket') {
          waiting++;
          m.visible = false;
          continue;
        }
        m.visible = true;
        if (st.where === 'paw') {
          m.position.copy(grip).add(tmp.set(1.5, 3, 2));
          m.rotation.set(0.25, -0.4, -0.15);
          m.scale.setScalar(IN_PAW);
          from[i] = { x: m.position.x, y: m.position.y, z: m.position.z };
        } else if (st.where === 'fly') {
          const start = from[i] ?? { x: RELEASE.x, y: -RELEASE.y, z: RELEASE.z };
          const p = tossAt(start, b.home, st.k);
          m.position.set(p.x, p.y, p.z);
          const spin = tumble(st.k);
          m.rotation.set(-spin, spin * 0.35, 0);
          m.scale.setScalar(IN_PAW + (1 - IN_PAW) * smooth(st.k / 0.6));
          flying = p;
        } else {
          // In the wall: a squash and a bounce on landing; the finale closes the gaps and sends a wave through.
          const s = st.settle;
          const bounce = s < 1 ? Math.sin(s * Math.PI) * (1 - s) * 3 : 0;
          const squash = s < 0.25 ? Math.sin((s / 0.25) * Math.PI) * 0.18 : 0;
          const close = finale ? beats.close : 0;
          const wave = finale ? beats.ripple(b.row, b.col) : 0;
          m.position.set(
            b.home.x,
            b.home.y + bounce - squash * CELL * 0.5 + wave * 2,
            b.home.z + wave * 3,
          );
          m.rotation.set(0, 0, 0);
          const grow = 1 + (GAP / (CELL - GAP)) * close;
          m.scale.set(grow * (1 + squash * 0.6), grow * (1 - squash), grow);
          b.melt(close);
        }
      }
      // The little blocks in the basket run out as the last ones are picked.
      basket.minis.forEach((mini, i) => {
        mini.visible = i < Math.min(basket.minis.length, waiting);
      });

      // The logo presses in once the wall is whole.
      if (logo) {
        logo.visible = fullFor >= 0;
        const k = fullFor < 0 ? 0 : 1 - Math.exp(-fullFor * 8) * Math.cos(fullFor * 13);
        logo.scale.setScalar(Math.max(0.01, 2.2 - 1.2 * k));
      }

      // The scan: beam from the phone down the wall, the screen filling in, a tick in the finale.
      const swept = sweptAt(progress);
      beam.group.visible = plan.step === 'scan';
      phone.show(grid, finale ? 1 : swept, finale ? clamp01(finaleFor / 0.35) : 0);
      if (beam.group.visible) {
        phone.tip.getWorldPosition(tmp);
        beam.set(tmp, swept);
        glow.position.set(WALL.x + SIDE / 2, -(WALL.y + swept * SIDE), CELL + 10);
        glow.intensity = 500 + Math.sin(t * 20) * 80;
      } else glow.intensity = 0;

      // Pip watches the block in hand or in the air, then the scan line, then cheers.
      if (finale && beats.cheer > 0) {
        fox.head.rotation.set(-0.12, 0.1, Math.sin(t * 6) * 0.1);
      } else {
        const look: Pt3 =
          flying ??
          (building ? toWorld(fox, paw, tmp) : slot(Math.min(N - 1, Math.floor(swept * N)), 2));
        const head = fox.head.getWorldPosition(tmp2);
        fox.head.rotation.set(
          Math.max(-0.45, Math.min(0.25, -(look.y - head.y) / 90)),
          Math.max(-0.35, Math.min(0.6, (look.x - head.x) / 110)),
          0,
        );
      }
      const perk = finale ? 0.18 : t - landAt < 0.3 ? 0.12 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // A puff of paper dust where a block lands.
      const age = t - landAt;
      puff.points.visible = age >= 0 && age < 0.45 && building;
      if (puff.points.visible) {
        for (let i = 0; i < PUFF; i++) {
          const a = (i / PUFF) * Math.PI * 2 + hash(i) * 0.4;
          const r = CELL * 0.45 + age * (20 + hash(i + 9) * 14);
          puff.set(
            i,
            landSlot.x + Math.cos(a) * r,
            landSlot.y - CELL * 0.45 + Math.abs(Math.sin(a)) * r * 0.5 + age * 6,
            landSlot.z + CELL / 2 + 1 + Math.sin(a) * 3,
          );
        }
        puff.mat.opacity = 0.85 * (1 - age / 0.45);
        puff.done();
      }

      // Finale sparkles around the finished code.
      sparks.points.visible = finale && beats.close > 0.6;
      if (sparks.points.visible) {
        const s = Math.max(0, finaleFor - 0.3);
        const c = world(WALL.x + SIDE / 2, WALL.y + SIDE / 2, CELL);
        for (let i = 0; i < SPARKS; i++) {
          const a = hash(i + 50) * Math.PI * 2;
          const r = SIDE * 0.42 + Math.min(1, s * 1.6) * (10 + hash(i + 70) * 16);
          const rise = ((s * 0.5 + hash(i + 90)) % 1) * 10;
          sparks.set(i, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r + rise, c.z);
        }
        sparks.mat.opacity = Math.max(0.35, 1 - s * 0.5);
        sparks.done();
      }
    },
  };
}
