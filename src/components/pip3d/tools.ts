import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  TorusGeometry,
  type Material,
} from 'three';
import type { Track } from './fox';

/**
 * Something Pip holds: a few flat-shaded parts around a grip at the origin.
 * Props point along -y out of the paw's fist (the way the forearm points), so
 * a hanging arm holds them pointing down; `tip` is the working end (a felt,
 * a bowl, a nib, a blade's edge) for reachWithTip.
 */
export interface Tool {
  group: Group;
  tip: Object3D;
}

export type ToolKind = 'marker' | 'spoon' | 'quill' | 'knife' | 'scissors';

const INK = '#1b1033';

function kit(track: Track) {
  const mat = (color: string | Color, side = false): Material =>
    track(
      new MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: 0.75,
        ...(side ? { side: DoubleSide } : {}),
      }),
    );
  const part = (parent: Object3D, g: BufferGeometry, m: Material, y = 0) => {
    const mesh = new Mesh(track(g), m);
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  };
  const point = (parent: Object3D, y: number) => {
    const o = new Object3D();
    o.position.y = y;
    parent.add(o);
    return o;
  };
  return { mat, part, point };
}

/** A fat felt marker in the accent colour: grip band in the paw, felt below. */
function marker(accent: Color, track: Track): Tool {
  const { mat, part, point } = kit(track);
  const group = new Group();
  part(group, new CylinderGeometry(2.1, 2.1, 20, 6), mat('#26222f'), 3);
  part(group, new CylinderGeometry(2.25, 2.25, 6, 6), mat(accent), 2);
  part(group, new CylinderGeometry(2.3, 2.3, 4, 6), mat('#0a0910'), 14);
  part(group, new CylinderGeometry(1.6, 2.1, 2.6, 6), mat('#c9c4da'), -8.3);
  part(group, new ConeGeometry(1.5, 3.4, 4), mat('#0a0910'), -11.2).rotation.x = Math.PI;
  return { group, tip: point(group, -12.9) };
}

/** How far the spoon's handle pokes up out of the fist, in model units. */
const SPOON_BUTT = 9;

/**
 * A big wooden spoon: long handle, flat oval bowl at the end. `handle` is the
 * handle's whole length; the bowl always hangs just past its far end, so a
 * longer spoon only moves the bowl (and the tip) further from the paw.
 */
function spoon(_accent: Color, track: Track, { handle = 34 }: ToolOptions = {}): Tool {
  const { mat, part, point } = kit(track);
  const group = new Group();
  const wood = mat('#c79a6b');
  const end = SPOON_BUTT - handle;
  part(group, new CylinderGeometry(1, 1.3, handle, 5), wood, (SPOON_BUTT + end) / 2);
  const bowl = part(group, new IcosahedronGeometry(4.2, 0), mat('#b4855a'), end - 2);
  bowl.scale.set(1, 1.5, 0.45);
  return { group, tip: point(group, end - 4) };
}

/** A quill: a feather in the accent tint on a thin shaft that ends in a nib. */
function quill(accent: Color, track: Track): Tool {
  const { mat, part, point } = kit(track);
  const group = new Group();
  part(group, new CylinderGeometry(0.5, 0.6, 26, 4), mat('#f4ecd8'), 2);
  const vane = new BufferGeometry();
  // One folded vane: a long leaf, creased down the shaft.
  vane.setAttribute(
    'position',
    new Float32BufferAttribute(
      [0, 14, 0, -4.5, 6, 0.8, 0, -1, 0, 0, 14, 0, 0, -1, 0, 4, 7, -0.8],
      3,
    ),
  );
  vane.computeVertexNormals();
  part(group, vane, mat(accent.clone().lerp(new Color('#fbf9ff'), 0.45), true), 2);
  part(group, new ConeGeometry(0.6, 3, 4), mat(INK), -12.5).rotation.x = Math.PI;
  return { group, tip: point(group, -14) };
}

/** A chef's knife: dark handle in the paw, a broad blade with a light edge. */
function knife(_accent: Color, track: Track): Tool {
  const { mat, part, point } = kit(track);
  const group = new Group();
  part(group, new BoxGeometry(2.2, 8, 2.6), mat('#3b3358'), 1);
  const blade = new BufferGeometry();
  blade.setAttribute(
    'position',
    new Float32BufferAttribute([-0.2, -3, 0, 4.2, -3, 0, -0.2, -20, 0], 3),
  );
  blade.computeVertexNormals();
  part(group, blade, mat('#d8d4e6', true));
  return { group, tip: point(group, -18) };
}

/** Big tailor's scissors: two blades and two finger rings, slightly open. */
function scissors(accent: Color, track: Track): Tool {
  const { mat, part, point } = kit(track);
  const group = new Group();
  const steel = mat('#d8d4e6');
  for (const side of [-1, 1]) {
    const half = new Group();
    half.rotation.z = side * 0.18;
    group.add(half);
    part(half, new BoxGeometry(1.2, 18, 0.6), steel, -9);
    const ring = part(half, new TorusGeometry(2.4, 0.7, 4, 8), mat(accent), 3.2);
    ring.position.x = side * 1.6;
  }
  part(group, new OctahedronGeometry(0.9, 0), mat(INK));
  return { group, tip: point(group, -16) };
}

/** Per-prop tweaks; props ignore what they have no use for. */
export interface ToolOptions {
  /** Handle length for long props (the spoon), in model units. */
  handle?: number;
}

const MAKERS: Record<ToolKind, (accent: Color, track: Track, options?: ToolOptions) => Tool> = {
  marker,
  spoon,
  quill,
  knife,
  scissors,
};

/**
 * Builds a prop, ready to add to a paw's grip.
 * @example fox.gripR.add(buildTool('spoon', accent, track, { handle: 60 }).group)
 */
export function buildTool(
  kind: ToolKind,
  accent: Color,
  track: Track,
  options?: ToolOptions,
): Tool {
  return MAKERS[kind](accent, track, options);
}
