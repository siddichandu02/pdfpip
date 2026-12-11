/*
 * Make GIF scene in 3D. A spiral-bound flipbook stands on a little easel,
 * its cover showing how many frames the GIF has, and a film strip hangs
 * above it with one empty frame per page. Pip, in a director's beret, holds a
 * clapperboard up in one paw. For each page the board claps (chalk dust puffs
 * off it), the other paw pinches the page's bottom corner, lifts it (the page
 * bends as it goes) and lets go, and the page swings on over the spiral to
 * hang behind the book, landing exactly when the work counts the flip. The
 * photo underneath drops into its frame on the strip with a little bounce.
 * Finale: the last page flips, a wrap clap, Pip thumbs through the book so
 * the pictures move like the GIF will (pages flutter over, speed lines, a
 * play head runs along the strip), then cheers with the board up. The
 * numbers live in flipPlan.ts.
 */
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Euler,
  Vector3,
  type Texture,
} from 'three';
import { buildFox, type Fox, type Track } from '../../../pip3d/fox';
import { reach, type Side } from '../../../pip3d/reach';
import { buildPoints, canvasTexture, hash } from './props3d';
import { aliveness, follow, world, type Pilot, type PilotContext } from './pilot';
import {
  BALL_HEIGHTS,
  BOOK_3D as B,
  FLICK,
  FLIP_PAGES as N,
  FLIP_PIP,
  FLIP_SCALE as S,
  FLIP_TURN,
  FLOOR_Y,
  GRAB,
  LET_GO,
  PILE,
  PINCH,
  REST,
  STRIP,
  boardUpAt,
  clapAt,
  flipFinale,
  flipTrip,
  flipsAt,
  frameX,
  pageAngle,
  pileLeft,
  pinchAt,
} from './flipPlan';

const INK = '#3b3358';
const PAPER = '#fffdf7';
/** Sheets in the book: the cover, then one page per frame. */
const SHEETS = N + 1;
/** Rows of the sheet mesh, so it can bend while it flips. */
const ROWS = 8;
/** How deep a sheet bows while it swings over. */
const CURL = 7;
/** Gap between sheets, so they never fight for the same depth. */
const SHEET_GAP = 0.45;
/** Pixels per scene unit on the page and frame canvases. */
const PX = 3;
const FLUTTER = 3;
const CHALK = 14;
const DUST = 16;
const SPARKLES = 14;
const SPEED_LINES = 3;
/** How high Pip rises on its toes to lift a page. */
const TIPTOE = 5;
/** Seconds a fresh frame on the strip takes to settle. */
const POP = 0.5;

/** Draws a page picture into a box: the user's photo, or the bouncing ball. */
function drawPicture(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  index: number,
  accent: string,
) {
  g.fillStyle = '#e7f6fd';
  g.fillRect(x, y, w, h);
  const lift = BALL_HEIGHTS[index % BALL_HEIGHTS.length] ?? 0;
  const ground = y + h * 0.86;
  g.strokeStyle = 'rgba(59,51,88,0.35)';
  g.lineWidth = h * 0.02;
  g.beginPath();
  g.moveTo(x + w * 0.08, ground);
  g.lineTo(x + w * 0.92, ground);
  g.stroke();
  const r = h * 0.09;
  const squash = lift === 0 ? 1.35 : 1;
  const cx = x + w * (0.2 + (index % BALL_HEIGHTS.length) * 0.12);
  const cy = ground - r / squash - lift * h * 0.55;
  g.fillStyle = '#ff6b8b';
  g.beginPath();
  g.ellipse(cx, cy, r * squash, r / squash, 0, 0, Math.PI * 2);
  g.fill();
  // A little shadow under the ball, smaller the higher it is.
  g.fillStyle = 'rgba(59,51,88,0.18)';
  g.beginPath();
  g.ellipse(cx, ground + 1, r * (1.2 - lift * 0.6), r * 0.25, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = accent;
  g.globalAlpha = 0.5;
  g.beginPath();
  g.arc(x + w * 0.85, y + h * 0.2, h * 0.07, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

/** Puts the user's photo over a drawn box once it loads, cropped to fill it. */
function drawPhoto(
  g: CanvasRenderingContext2D,
  tex: Texture,
  url: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const img = new Image();
  img.onload = () => {
    const iw = img.naturalWidth || w;
    const ih = img.naturalHeight || h;
    const scale = Math.max(w / iw, h / ih);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(img, x + (w - iw * scale) / 2, y + (h - ih * scale) / 2, iw * scale, ih * scale);
    g.restore();
    tex.needsUpdate = true;
  };
  img.src = url;
}

/** Page i of the book: paper with the picture inset and the page number in the corner. */
function pageTexture(track: Track, index: number, url: string | undefined, accent: string) {
  const w = B.w * PX;
  const h = B.h * PX;
  const inset = 7 * PX;
  const box = { x: inset, y: inset + 3 * PX, w: w - inset * 2, h: h - inset * 2 - 3 * PX };
  const made = canvasTexture(track, w, h, (g) => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    drawPicture(g, box.x, box.y, box.w, box.h, index, accent);
    g.fillStyle = 'rgba(59,51,88,0.45)';
    g.font = `700 ${5 * PX}px "Plus Jakarta Sans", system-ui, sans-serif`;
    g.textAlign = 'right';
    g.fillText(String(index + 1), w - 4 * PX, h - 2.4 * PX);
  });
  if (url && made.g) drawPhoto(made.g, made.tex, url, box.x, box.y, box.w, box.h);
  return made.tex;
}

/** A frame on the film strip, showing page i's picture. */
function frameTexture(track: Track, index: number, url: string | undefined, accent: string) {
  const w = 64;
  const h = 48;
  const made = canvasTexture(track, w, h, (g) => drawPicture(g, 0, 0, w, h, index, accent));
  if (url && made.g) drawPhoto(made.g, made.tex, url, 0, 0, w, h);
  return made.tex;
}

/** The cover: the accent card with the book's name and how many frames it has. */
function coverTexture(track: Track, accent: string, frames: number) {
  const w = B.w * PX;
  const h = B.h * PX;
  return canvasTexture(track, w, h, (g) => {
    g.fillStyle = accent;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 6; i++) g.fillRect(0, h * 0.62 + i * 3 * PX, w, PX);
    g.fillStyle = PAPER;
    g.beginPath();
    g.roundRect(w * 0.14, h * 0.22, w * 0.72, h * 0.32, 4 * PX);
    g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${9 * PX}px "Bricolage Grotesque", system-ui, sans-serif`;
    g.fillText('flipbook', w / 2, h * 0.34);
    g.font = `700 ${5 * PX}px "Plus Jakarta Sans", system-ui, sans-serif`;
    g.fillText(`${frames} frames`, w / 2, h * 0.47);
  }).tex;
}

/** The strip itself: dark film with sprocket holes along both edges. */
function stripTexture(track: Track) {
  const w = STRIP.w * PX;
  const h = STRIP.h * PX;
  return canvasTexture(track, w, h, (g) => {
    g.fillStyle = '#2c2440';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbf9ff';
    g.globalAlpha = 0.85;
    const holes = 22;
    for (let i = 0; i < holes; i++) {
      const x = ((i + 0.5) / holes) * w - 1.2 * PX;
      g.beginPath();
      g.roundRect(x, 1.2 * PX, 2.4 * PX, 1.8 * PX, PX * 0.5);
      g.roundRect(x, h - 3 * PX, 2.4 * PX, 1.8 * PX, PX * 0.5);
      g.fill();
    }
    g.globalAlpha = 0.18;
    for (let i = 0; i < N; i++) {
      const cx = ((i + 0.5) / N) * w;
      g.strokeStyle = '#fbf9ff';
      g.lineWidth = PX * 0.6;
      g.setLineDash([PX * 1.6, PX]);
      g.strokeRect(cx - 9 * PX, h / 2 - 6.5 * PX, 18 * PX, 13 * PX);
    }
  }).tex;
}

/** The clapperboard's slate: chalk words that change with each frame. */
function slateCanvas(track: Track) {
  const made = canvasTexture(track, 112, 72, () => {});
  return {
    tex: made.tex,
    write(main: string, small: string) {
      const g = made.g;
      if (!g) return;
      g.fillStyle = '#2c2440';
      g.fillRect(0, 0, 112, 72);
      g.strokeStyle = 'rgba(251,249,255,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(6, 24);
      g.lineTo(106, 24);
      g.moveTo(56, 24);
      g.lineTo(56, 66);
      g.stroke();
      g.fillStyle = '#fbf9ff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText('pdfpip', 56, 13);
      g.font = '800 26px "Bricolage Grotesque", system-ui, sans-serif';
      g.fillText(main, 31, 46);
      g.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText(small, 84, 46);
      made.tex.needsUpdate = true;
    },
  };
}

/** Diagonal stripes for the clapper's sticks. */
function stripeTexture(track: Track, accent: string) {
  return canvasTexture(track, 128, 16, (g) => {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, 128, 16);
    g.fillStyle = accent;
    for (let x = -16; x < 140; x += 22) {
      g.beginPath();
      g.moveTo(x, 16);
      g.lineTo(x + 11, 16);
      g.lineTo(x + 21, 0);
      g.lineTo(x + 10, 0);
      g.fill();
    }
  }).tex;
}

/** A clapperboard: the handle at the grip, the slate above it and the striped stick hinged along its top. */
function buildClapper(track: Track, accent: string) {
  const outer = new Group();
  outer.name = 'clapper';
  const inner = new Group();
  inner.scale.setScalar(1.05);
  outer.add(inner);
  const slate = slateCanvas(track);
  const board = new Mesh(
    track(new BoxGeometry(14, 9, 0.8)),
    track(new MeshStandardMaterial({ color: '#2c2440', roughness: 0.8, flatShading: true })),
  );
  board.position.y = 6.5;
  const face = new Mesh(
    track(new PlaneGeometry(13.4, 8.6)),
    track(new MeshStandardMaterial({ map: slate.tex, roughness: 0.9 })),
  );
  face.position.set(0, 6.5, 0.42);
  const stripes = stripeTexture(track, accent);
  const stickMat = track(new MeshStandardMaterial({ map: stripes, roughness: 0.6 }));
  const lower = new Mesh(track(new BoxGeometry(14, 2, 0.9)), stickMat);
  lower.position.y = 12;
  const hinge = new Group();
  hinge.name = 'clapper-stick';
  hinge.position.set(-7, 13.1, 0);
  const stick = new Mesh(track(new BoxGeometry(14.4, 2, 0.9)), stickMat);
  stick.position.set(7.2, 1, 0);
  hinge.add(stick);
  const pin = new Mesh(
    track(new CylinderGeometry(0.6, 0.6, 1.4, 8)),
    track(new MeshStandardMaterial({ color: '#d6a74a', roughness: 0.35, metalness: 0.6 })),
  );
  pin.rotation.x = Math.PI / 2;
  pin.position.set(-7, 13.1, 0);
  const handle = new Mesh(
    track(new CylinderGeometry(1, 1.2, 3.2, 8)),
    track(new MeshStandardMaterial({ color: '#8a6a52', roughness: 0.8, flatShading: true })),
  );
  handle.position.y = 0.8;
  const tip = new Object3D();
  tip.name = 'clapper-top';
  tip.position.set(0, 13.6, 0);
  inner.add(board, face, lower, hinge, pin, handle, tip);
  return { group: outer, hinge, slate, tip };
}

/** A director's beret on Pip's head, tipped over one ear, with a little stalk on top. */
function buildBeret(fox: Fox, track: Track, color: Color) {
  const beret = new Group();
  beret.name = 'beret';
  const mat = track(new MeshStandardMaterial({ color, roughness: 0.95, flatShading: true }));
  const crown = new Mesh(track(new SphereGeometry(11.5, 14, 8)), mat);
  crown.scale.set(1, 0.32, 1);
  const band = new Mesh(track(new TorusGeometry(9.6, 0.9, 6, 18)), mat);
  band.rotation.x = Math.PI / 2;
  band.position.y = -1.6;
  const stalk = new Mesh(track(new CylinderGeometry(0.4, 0.8, 2.2, 6)), mat);
  stalk.position.y = 4.4;
  beret.add(crown, band, stalk);
  beret.position.set(2.5, 25.5, -1);
  beret.rotation.set(-0.1, 0, -0.28);
  fox.head.add(beret);
  return beret;
}

/** One sheet of the book: hinged at its top edge, picture in front, plain paper behind; it can bend. */
function buildSheet(track: Track, front: Texture | null, name: string) {
  const pivot = new Group();
  pivot.name = name;
  const geo = track(new PlaneGeometry(B.w, B.h, 1, ROWS));
  geo.translate(0, -B.h / 2, 0);
  const base = Float32Array.from((geo.attributes.position as BufferAttribute).array);
  const face = new Mesh(
    geo,
    track(
      new MeshStandardMaterial({
        ...(front ? { map: front } : { color: PAPER }),
        roughness: 0.85,
        side: FrontSide,
      }),
    ),
  );
  const back = new Mesh(
    geo,
    track(new MeshStandardMaterial({ color: '#f1ece0', roughness: 0.9, side: BackSide })),
  );
  pivot.add(face, back);
  return {
    pivot,
    face,
    /** Bows the sheet: positive bends the bottom back toward the book. */
    bend(amount: number) {
      const pos = geo.attributes.position as BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = base[i * 3 + 1] ?? 0;
        const f = -y / B.h;
        pos.setZ(i, -amount * f * f);
      }
      pos.needsUpdate = true;
    },
  };
}

/** Puts a paw at `paw` (body space) and turns whatever it holds to `turn` in the world. */
function holdFacing(fox: Fox, side: Side, paw: Vector3, turn: Quaternion) {
  const grip = side === 'L' ? fox.gripL : fox.gripR;
  fox.root.updateMatrixWorld(true);
  reach(fox, side, paw);
  fox.root.updateMatrixWorld(true);
  const parentTurn = (grip.parent ?? grip).getWorldQuaternion(new Quaternion());
  grip.quaternion.copy(parentTurn.invert().multiply(turn));
  grip.updateMatrixWorld(true);
}

/** Builds the Make GIF scene's 3D cast and returns its per-frame update. */
export function flipPilot(ctx: PilotContext): Pilot {
  const { track } = ctx;
  const mat = (color: string | Color, extra: Record<string, unknown> = {}) =>
    track(new MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra }));
  const accentCss = `#${ctx.accent.getHexString()}`;
  const coil = ctx.accent.getHex() === new Color('#7c5cff').getHex() ? '#4cc9f0' : '#7c5cff';
  const photoOf = (i: number) =>
    ctx.thumbs.length ? ctx.thumbs[i % ctx.thumbs.length] : undefined;
  const pageMaps = Array.from({ length: N }, (_, i) =>
    pageTexture(track, i, photoOf(i), accentCss),
  );

  // The easel: two front legs, a back leg and a ledge under the book.
  const wood = mat('#8a6a52');
  const bottom = B.top + B.h * Math.cos(B.lean);
  const lift = B.h * Math.sin(B.lean);
  [-1, 1].forEach((s) => {
    const len = FLOOR_Y - bottom + 8;
    const leg = new Mesh(track(new BoxGeometry(2.4, len, 2.4)), wood);
    leg.position.copy(world(B.x + s * (B.w / 2 - 10), bottom + len / 2 - 6, B.z + lift - 2));
    leg.rotation.z = s * 0.1;
    ctx.scene.add(leg);
  });
  const backLeg = new Mesh(track(new BoxGeometry(2.4, FLOOR_Y - B.top + 2, 2.4)), wood);
  backLeg.position.copy(world(B.x, (FLOOR_Y + B.top) / 2, B.z - 14));
  backLeg.rotation.x = -0.32;
  ctx.scene.add(backLeg);
  const ledge = new Mesh(track(new BoxGeometry(B.w + 6, 3, 6)), mat('#b9834f'));
  ledge.position.copy(world(B.x, bottom + 1.5, B.z + lift + 1));
  ctx.scene.add(ledge);
  // A paper rug under the easel.
  const rug = new Mesh(track(new BoxGeometry(110, 0.6, 40)), mat('#e9e3f7', { roughness: 0.95 }));
  rug.position.copy(world(B.x - 14, FLOOR_Y - 0.3, B.z + 6));
  ctx.scene.add(rug);

  // The book: a back cover, the sheets and the spiral, all hinged at the top and leaning back.
  const book = new Group();
  book.name = 'book';
  book.position.copy(world(B.x, B.top, B.z));
  book.rotation.x = -B.lean;
  ctx.scene.add(book);
  const backCover = new Mesh(track(new BoxGeometry(B.w + 2, B.h + 1, 1.4)), mat(accentCss));
  backCover.position.set(0, -B.h / 2 - 0.5, -0.8);
  book.add(backCover);
  const cover = buildSheet(track, coverTexture(track, accentCss, ctx.slices ?? N), 'sheet-0');
  const sheets = [cover, ...pageMaps.map((m, i) => buildSheet(track, m, `sheet-${i + 1}`))];
  sheets.forEach((s, j) => {
    s.pivot.position.z = (SHEETS - j) * SHEET_GAP;
    book.add(s.pivot);
  });
  const coilMat = mat(coil, { roughness: 0.4, metalness: 0.3, flatShading: false });
  for (let i = 0; i < 11; i++) {
    const ring = new Mesh(track(new TorusGeometry(2.4, 0.42, 6, 14)), coilMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-B.w / 2 + 6 + i * ((B.w - 12) / 10), 0.4, SHEETS * SHEET_GAP * 0.5);
    book.add(ring);
  }
  // The pinch point on each sheet, for the paw to find.
  const corners = sheets.map((s, j) => {
    const c = new Object3D();
    c.name = `corner-${j}`;
    c.position.set(-B.w / 2 + PINCH.x, -(B.h - PINCH.y), 0.4);
    s.pivot.add(c);
    return c;
  });
  // Spare sheets that flutter over while Pip thumbs through in the finale.
  const flutter = Array.from({ length: FLUTTER }, (_, i) => {
    const s = buildSheet(track, pageMaps[i] ?? null, `flutter-${i}`);
    s.pivot.position.z = (SHEETS + 0.5) * SHEET_GAP;
    s.pivot.visible = false;
    book.add(s.pivot);
    return s;
  });

  // The film strip above, hanging from two cords, with a frame per page that fills in as it lands.
  const strip = new Group();
  strip.name = 'film-strip';
  const film = new Mesh(
    track(new PlaneGeometry(STRIP.w, STRIP.h)),
    track(new MeshStandardMaterial({ map: stripTexture(track), roughness: 0.6 })),
  );
  film.position.copy(world(STRIP.x + STRIP.w / 2, STRIP.y + STRIP.h / 2, STRIP.z));
  strip.add(film);
  [0.1, 0.9].forEach((f) => {
    const cord = new Mesh(track(new BoxGeometry(0.5, STRIP.y + 10, 0.5)), mat(INK));
    cord.position.copy(world(STRIP.x + STRIP.w * f, (STRIP.y - 10) / 2, STRIP.z - 0.5));
    const peg = new Mesh(track(new BoxGeometry(2.2, 5, 1.6)), mat('#b9834f'));
    peg.position.copy(world(STRIP.x + STRIP.w * f, STRIP.y + 1, STRIP.z + 0.6));
    strip.add(cord, peg);
  });
  const frames = Array.from({ length: N }, (_, i) => {
    const m = new Mesh(
      track(new PlaneGeometry(18, 13)),
      track(new MeshBasicMaterial({ map: frameTexture(track, i, photoOf(i), accentCss) })),
    );
    m.name = `frame-${i}`;
    m.position.copy(world(frameX(i), STRIP.y + STRIP.h / 2, STRIP.z + 0.3));
    m.visible = false;
    strip.add(m);
    return { mesh: m, at: -1 };
  });
  const playHead = new Mesh(
    track(new PlaneGeometry(22, STRIP.h + 4)),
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
  playHead.name = 'play-head';
  strip.add(playHead);
  ctx.scene.add(strip);

  // The pile of photos on the floor that the helper takes from.
  const pile = Array.from({ length: 3 }, (_, i) => {
    const card = new Group();
    const back = new Mesh(track(new BoxGeometry(20, 0.8, 15)), mat(PAPER));
    const pic = new Mesh(
      track(new PlaneGeometry(17, 12)),
      track(new MeshBasicMaterial({ map: frameTexture(track, i + 3, photoOf(i + 3), accentCss) })),
    );
    pic.rotation.x = -Math.PI / 2;
    pic.position.y = 0.45;
    card.add(back, pic);
    card.position.copy(world(PILE.x - 6 + (i % 2) * 2, FLOOR_Y - 0.4 - i * 1, 4));
    card.rotation.y = (i % 2 ? 1 : -1) * 0.2;
    card.rotation.x = 0.35;
    ctx.scene.add(card);
    return card;
  });

  // Pip, its beret and the clapperboard.
  const fox = buildFox(ctx.pip, track);
  fox.root.name = 'pip';
  fox.gripL.name = 'pip-paw-L';
  fox.gripR.name = 'pip-paw-R';
  fox.root.scale.setScalar(S);
  ctx.scene.add(fox.root);
  buildBeret(fox, track, new Color(INK).lerp(ctx.accent, 0.25));
  const clapper = buildClapper(track, accentCss);
  fox.gripL.add(clapper.group);
  let written = '';
  const write = (main: string, small: string) => {
    if (written === main + small) return;
    written = main + small;
    clapper.slate.write(main, small);
  };

  // Chalk dust off each clap, paper dust when a page lands, speed lines and finale sparkles.
  const chalk = buildPoints(CHALK, 3, new Color('#f4f1ff'), track, false);
  const dust = buildPoints(DUST, 3.2, new Color('#fff4d6'), track, true);
  const sparkles = buildPoints(SPARKLES, 5, new Color('#fff4c9'), track, true);
  ctx.scene.add(chalk.points, dust.points, sparkles.points);
  const lineMat = track(
    new MeshBasicMaterial({
      color: ctx.accent,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lines = Array.from({ length: SPEED_LINES }, (_, i) => {
    const l = new Mesh(track(new PlaneGeometry(16 - i * 3, 1.4)), lineMat);
    l.name = `speed-${i}`;
    ctx.scene.add(l);
    return l;
  });

  const target = new Vector3();
  const restPaw = new Vector3(10, 14, 7);
  const a = new Vector3();
  const clapTop = new Vector3();
  let lastFlips = 0;
  let landedAt = -10;
  let snapFor = -1;
  let snapAt = -10;
  let wrapSnapped = false;
  let finaleFor = -1;
  let headX = 0;
  let headY = 0;

  const turn = new Quaternion();
  const euler = new Euler();
  /** How far over sheet j is: flipped ones hang behind (fanned a touch), the one in play swings. */
  const angleOf = (j: number, trip: ReturnType<typeof flipTrip>, last: number, flips: number) => {
    const hung = REST - (SHEETS - j) * 0.02;
    if (trip.step === 'finale') return j < N - 1 ? hung : j === N - 1 ? pageAngle(last) : 0;
    if (j < flips) return hung;
    if (trip.step === 'flip' && j === trip.sheet) return pageAngle(trip.k);
    return 0;
  };
  /** Sets sheet j over by `ang` radians (toward the viewer, up and round behind). */
  const setSheet = (j: number, ang: number) => {
    const s = sheets[j];
    if (!s) return;
    s.pivot.rotation.x = ang === 0 ? 0 : -ang;
    // Past upright the sheet is behind the book: hung ones sit behind the back cover, the cover outermost.
    s.pivot.position.z =
      ang > Math.PI / 2 ? -1.6 - (SHEETS - j) * SHEET_GAP : (SHEETS - j) * SHEET_GAP;
  };

  return {
    update(progress, t, dt) {
      const q = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
      const trip = flipTrip(q);
      const finale = trip.step === 'finale';
      finaleFor = finale ? (finaleFor < 0 ? 0 : finaleFor + dt) : -1;
      const beats = flipFinale(Math.max(0, finaleFor));
      const flips = finale ? (beats.last >= 1 ? N : N - 1) : flipsAt(q);

      // A page landed: dust off the top and its picture drops into the strip.
      if (flips > lastFlips) {
        landedAt = t;
        for (let i = lastFlips; i < flips; i++) {
          const f = frames[i];
          if (f) f.at = t;
        }
      } else if (flips < lastFlips) {
        // Back at the start (the lab's "Play again").
        frames.forEach((f, i) => {
          if (i >= flips) f.at = -1;
        });
        landedAt = -10;
        snapFor = -1;
        wrapSnapped = false;
      }
      lastFlips = flips;

      // Pip: a quarter turn toward the book, leaning in to flip, a hop at the end.
      const pinch = finale ? beats.thumb : pinchAt(trip);
      // Up on its toes as it lifts the page, back down once it lets go.
      const tiptoe =
        trip.step === 'flip' ? pinch * Math.min(1, pageAngle(trip.k) / LET_GO) * TIPTOE : 0;
      fox.root.position.copy(world(FLIP_PIP.x, FLOOR_Y - beats.hop * 7 - tiptoe, FLIP_PIP.z));
      fox.root.rotation.set(0.03, FLIP_TURN - beats.cheer * 0.35, 0);
      aliveness(fox, t, 0, 0);
      fox.body.rotation.z = -pinch * 0.08;
      fox.root.updateMatrixWorld(true);

      // The sheets: flipped ones hang behind, the one in Pip's paw swings over and bends.
      sheets.forEach((s, j) => {
        const ang = angleOf(j, trip, beats.last, flips);
        setSheet(j, ang);
        const moving = ang > 0.01 && ang < REST - 0.2;
        s.bend(moving ? CURL * Math.sin((ang / REST) * Math.PI) : 0);
      });
      book.updateMatrixWorld(true);

      // Thumbing through: the front page shows each picture in turn and spare pages flutter over.
      const thumbing = finale && beats.thumb > 0.05;
      const front = sheets[N];
      if (front) {
        const shown = thumbing ? Math.floor(finaleFor / FLICK) % N : N - 1;
        const map = pageMaps[shown] ?? null;
        const m = front.face.material as MeshStandardMaterial;
        if (m.map !== map) {
          m.map = map;
          m.needsUpdate = true;
        }
        front.face.name = `showing-${shown}`;
      }
      flutter.forEach((f, i) => {
        f.pivot.visible = thumbing;
        if (!thumbing) return;
        const k = (finaleFor * 2.6 + i / FLUTTER) % 1;
        const ang = k * REST;
        f.pivot.rotation.x = -ang;
        f.bend(CURL * Math.sin(k * Math.PI));
        f.pivot.position.z = ang > Math.PI / 2 ? -1.2 : (SHEETS + 0.5) * SHEET_GAP;
      });

      // The flipping paw: rest, out to the page corner, along with the page, then back.
      const j = finale ? N : trip.sheet;
      const sheet = sheets[j];
      const corner = corners[j];
      if (sheet && corner && pinch > 0) {
        if (!finale && trip.step === 'flip' && trip.k > GRAB) {
          // Let go: the paw starts back from where the page left it.
          const keep = { x: sheet.pivot.rotation.x, z: sheet.pivot.position.z };
          setSheet(j, LET_GO);
          book.updateMatrixWorld(true);
          corner.getWorldPosition(a);
          sheet.pivot.rotation.x = keep.x;
          sheet.pivot.position.z = keep.z;
          book.updateMatrixWorld(true);
        } else corner.getWorldPosition(a);
        if (thumbing) a.y += Math.sin(finaleFor * 40) * 0.8;
        fox.body.worldToLocal(target.copy(a));
        target.lerpVectors(restPaw, target, pinch);
      } else target.copy(restPaw);
      if (finale && beats.cheer > 0) target.lerp(a.set(12, 30, 6), beats.cheer);
      reach(fox, 'R', target, new Vector3(0.6, -1, -0.2));
      fox.root.updateMatrixWorld(true);

      // The clapperboard: held up to clap before each page, lowered while flipping.
      const up = finale ? Math.max(1 - beats.thumb, beats.cheer) : boardUpAt(trip);
      const open = finale ? (finaleFor < 0.7 ? beats.wrap : 0) : clapAt(trip);
      // Held out to the side, clear of Pip's face, leaning out a little and facing the viewer.
      euler.set(0.1, -FLIP_TURN * 0.6, 0.35 - up * 0.15);
      holdFacing(
        fox,
        'L',
        a.set(-14 - up * 5, 12 + up * 12 + beats.cheer * 3, 4),
        turn.setFromEuler(euler),
      );
      clapper.hinge.rotation.z = open * 0.65;
      // Snap: chalk dust off the sticks and the ears jump.
      if (!finale && trip.step === 'clap' && trip.k >= 0.86 && snapFor !== trip.sheet) {
        snapFor = trip.sheet;
        snapAt = t;
      }
      if (finale && !wrapSnapped && finaleFor >= 0.63) {
        wrapSnapped = true;
        snapAt = t;
      }
      write(
        finale ? 'wrap' : String(Math.min(N, trip.step === 'settle' ? flips : flips + 1)),
        finale ? 'that’s it' : `of ${N}`,
      );
      clapper.tip.getWorldPosition(clapTop);
      const since = t - snapAt;
      chalk.points.visible = since >= 0 && since < 0.7;
      if (chalk.points.visible) {
        for (let i = 0; i < CHALK; i++) {
          const ang = hash(i + 5) * Math.PI * 2;
          const sp = 8 + hash(i + 11) * 14;
          chalk.set(
            i,
            clapTop.x + Math.cos(ang) * sp * since,
            clapTop.y + Math.abs(Math.sin(ang)) * sp * since * 0.8 + since * 4,
            clapTop.z + hash(i + 23) * 6 * since,
          );
        }
        chalk.mat.opacity = 0.8 * (1 - since / 0.7);
        chalk.done();
      }

      // Pip watches the page go over, then the strip as each frame drops in.
      const flipping = trip.step === 'flip' || (finale && beats.last < 1);
      const wantY = finale
        ? thumbing
          ? 0.05
          : -0.2
        : flipping
          ? 0.15
          : trip.step === 'clap'
            ? -0.35
            : 0;
      const wantX = flipping
        ? -0.25
        : trip.step === 'settle'
          ? -0.18
          : finale && beats.cheer > 0
            ? -0.2
            : 0.05;
      headY = follow(headY, wantY, 6, dt);
      headX = follow(headX, wantX, 6, dt);
      fox.head.rotation.set(headX, headY, 0);
      const perk = since >= 0 && since < 0.3 ? 0.22 : finale ? 0.15 : 0;
      fox.earL.rotation.z = 0.32 + perk;
      fox.earR.rotation.z = -0.32 - perk;

      // Paper dust puffs off the spiral as a page lands.
      const sinceLand = t - landedAt;
      dust.points.visible = sinceLand >= 0 && sinceLand < 0.8;
      if (dust.points.visible) {
        for (let i = 0; i < DUST; i++) {
          const x = B.x - B.w / 2 + hash(i + 31) * B.w;
          dust.set(
            i,
            x + (hash(i + 37) - 0.5) * 10 * sinceLand,
            -B.top + 2 + sinceLand * (10 + hash(i + 41) * 14),
            B.z + 4 + hash(i + 43) * 8,
          );
        }
        dust.mat.opacity = 0.9 * (1 - sinceLand / 0.8);
        dust.done();
      }

      // The strip: frames drop in with a little bounce; in the finale a play head runs along it.
      frames.forEach((f) => {
        f.mesh.visible = f.at >= 0;
        if (!f.mesh.visible) return;
        const e = Math.min(1, (t - f.at) / POP);
        const bounce = Math.sin(e * Math.PI) * (1 - e);
        f.mesh.position.y = -(STRIP.y + STRIP.h / 2) + bounce * 6 + (1 - e) * 4;
        f.mesh.scale.setScalar(1 + bounce * 0.35);
      });
      const play = thumbing ? (finaleFor * 1.4) % 1 : -1;
      playHead.visible = play >= 0;
      if (play >= 0) {
        playHead.position.copy(
          world(STRIP.x + play * STRIP.w, STRIP.y + STRIP.h / 2, STRIP.z + 0.6),
        );
        (playHead.material as MeshBasicMaterial).opacity = 0.45 * beats.thumb;
        frames.forEach((f, i) => {
          const near = Math.max(0, 1 - Math.abs(frameX(i) - (STRIP.x + play * STRIP.w)) / 14);
          f.mesh.scale.setScalar(1 + near * 0.18);
        });
      }

      // The pile shrinks as the helper takes photos to the book.
      const left = pileLeft(flips);
      pile.forEach((card, i) => {
        card.visible = i < left;
      });

      // Speed lines whoosh off the book while Pip thumbs through.
      lines.forEach((l, i) => {
        l.visible = thumbing;
        if (!thumbing) return;
        const k = (finaleFor * 2 + i * 0.3) % 1;
        l.position.copy(world(B.x + B.w / 2 + 6 + k * 14, B.top + 18 + i * 12, B.z + 8));
      });
      lineMat.opacity = thumbing ? 0.8 * beats.thumb : 0;

      // Finale sparkles round the book and along the strip.
      sparkles.points.visible = finale && beats.cheer > 0;
      if (sparkles.points.visible) {
        for (let i = 0; i < SPARKLES; i++) {
          const k = (finaleFor * 0.7 + hash(i + 70)) % 1;
          const onStrip = i % 2 === 0;
          sparkles.set(
            i,
            onStrip ? STRIP.x + hash(i + 80) * STRIP.w : B.x - B.w / 2 + hash(i + 80) * (B.w + 20),
            onStrip
              ? -(STRIP.y + STRIP.h + 6) + k * 16
              : -(B.top + 10 + hash(i + 85) * B.h) + k * 18,
            B.z + 10 + hash(i + 90) * 16,
          );
        }
        sparkles.mat.opacity = beats.cheer * 0.9;
        sparkles.done();
      }
    },
  };
}
