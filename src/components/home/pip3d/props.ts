import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import type { Track } from '../../pip3d/fox';
import { crisp } from '../../pip3d/look';

/** Page size in model units (about A4 in proportion). */
export const PAGE_W = 11;
export const PAGE_H = 15;

/** A tiny document drawn once: a coloured title band and grey lines. */
function pageTexture(band: string, track: Track) {
  const c = document.createElement('canvas');
  c.width = 88;
  c.height = 120;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fbf9ff';
    g.fillRect(0, 0, 88, 120);
    g.fillStyle = band;
    g.fillRect(10, 12, 68, 14);
    g.fillStyle = '#c9c2dd';
    for (let y = 36; y < 108; y += 10) g.fillRect(10, y, y % 20 ? 68 : 48, 4);
  }
  const t = track(new CanvasTexture(c));
  crisp(t);
  return t;
}

export interface Props {
  /** Loose sheets for stacking, juggling and napping on. */
  pages: Mesh[];
  plane: Group;
  booklet: { root: Group; flip: Group; left: Group; right: Group };
  ball: Mesh;
  tray: Group;
  /** The sheet Pip holds after a drop; its picture is swapped for the real first page. */
  caught: Mesh;
  confetti: Mesh[];
  setCaughtPicture: (texture: Texture | null) => void;
}

/** Everything Pip plays with, built once and hidden until a game needs it. */
export function buildProps(colors: Record<string, Color>, track: Track): Props {
  const sheet = track(new PlaneGeometry(PAGE_W, PAGE_H));
  const bands = ['coral', 'violet', 'sky', 'mint', 'sunshine'];
  const pageMats = bands.map((name) =>
    track(
      new MeshStandardMaterial({
        map: pageTexture(`#${(colors[name] ?? new Color('#7c5cff')).getHexString()}`, track),
        side: DoubleSide,
        roughness: 0.9,
      }),
    ),
  );
  const pages = Array.from({ length: 7 }, (_, i) => {
    const m = new Mesh(sheet, pageMats[i % pageMats.length]);
    m.visible = false;
    return m;
  });

  const paper = (color: Color | string) =>
    track(
      new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, side: DoubleSide }),
    );

  // A paper plane: two wings folded down from a keel. Nose points along +x.
  const planeGeo = track(new BufferGeometry());
  planeGeo.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        // left wing
        9, 0, 0, -7, 0.6, 0, -7, 0, -6,
        // right wing
        9, 0, 0, -7, 0, 6, -7, 0.6, 0,
        // keel
        9, 0, 0, -7, 0.6, 0, -7, -3, 0,
      ],
      3,
    ),
  );
  planeGeo.computeVertexNormals();
  const plane = new Group();
  plane.add(new Mesh(planeGeo, paper('#fbf9ff')));
  plane.visible = false;

  // A booklet: two covers on a spine and one page that keeps turning.
  const cover = paper(colors.coral ?? '#ff6b8b');
  const leaf = paper('#fbf9ff');
  const half = track(new BoxGeometry(PAGE_W, 0.5, PAGE_H));
  half.translate(PAGE_W / 2, 0, 0);
  const leafGeo = track(new PlaneGeometry(PAGE_W - 0.6, PAGE_H - 0.8));
  leafGeo.rotateX(-Math.PI / 2);
  leafGeo.translate((PAGE_W - 0.6) / 2, 0.4, 0);
  const booklet = new Group();
  const right = new Group();
  right.add(new Mesh(half, cover));
  const left = new Group();
  const leftCover = new Mesh(half, cover);
  leftCover.rotation.z = Math.PI;
  left.add(leftCover);
  const flip = new Group();
  flip.add(new Mesh(leafGeo, leaf));
  const rest = new Mesh(leafGeo, leaf);
  right.add(rest);
  booklet.add(left, right, flip);
  booklet.visible = false;

  // A crumpled page: a twenty-sided ball with its corners pushed in and out.
  const ballGeo = track(new IcosahedronGeometry(4, 1));
  const pos = ballGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 0.78 + ((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1) * 0.38;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  ballGeo.computeVertexNormals();
  const ball = new Mesh(ballGeo, paper('#f1edfb'));
  ball.visible = false;

  // A violet tray Pip holds out for a file being dragged in.
  const tray = new Group();
  const violet = colors.violet ?? new Color('#7c5cff');
  const trayMat = paper(violet);
  const floor = new Mesh(track(new BoxGeometry(20, 1, 14)), trayMat);
  tray.add(floor);
  const lipMat = paper(violet.clone().lerp(new Color('#ffffff'), 0.25));
  for (const [w, d, x, z] of [
    [20, 1, 0, 6.6],
    [20, 1, 0, -6.6],
    [1, 14, 9.6, 0],
    [1, 14, -9.6, 0],
  ] as const) {
    const lip = new Mesh(track(new BoxGeometry(w, 2.6, d)), lipMat);
    lip.position.set(x, 1.3, z);
    tray.add(lip);
  }
  tray.visible = false;

  // The caught file: a page that wears the real first page when there is one.
  const generic = pageMats[0];
  const caughtMat = track(
    new MeshStandardMaterial({ map: generic?.map ?? null, side: DoubleSide, roughness: 0.9 }),
  );
  const caught = new Mesh(sheet, caughtMat);
  caught.visible = false;
  const setCaughtPicture = (texture: Texture | null) => {
    caughtMat.map = texture ?? generic?.map ?? null;
    caughtMat.needsUpdate = true;
  };

  // Paper confetti in every accent.
  const bit = track(new PlaneGeometry(1.8, 1.1));
  const bitMats = ['coral', 'violet', 'mint', 'sunshine', 'sky'].map((n) =>
    paper(colors[n] ?? '#ffffff'),
  );
  const confetti = Array.from({ length: 28 }, (_, i) => {
    const m = new Mesh(bit, bitMats[i % bitMats.length]);
    m.visible = false;
    return m;
  });

  return {
    pages,
    plane,
    booklet: { root: booklet, flip, left, right },
    ball,
    tray,
    caught,
    confetti,
    setCaughtPicture,
  };
}
