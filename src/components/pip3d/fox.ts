import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  FrontSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  SphereGeometry,
  type Material,
} from 'three';

export type Track = <T extends { dispose: () => void }>(thing: T) => T;

/** Every joint Pip can move, so an animation is just a set of angles. */
export interface Fox {
  root: Group;
  /** Hips: lean, hop and sit all move this. */
  body: Group;
  head: Group;
  earL: Group;
  earR: Group;
  /** Screen-left and screen-right arms, hinged at the shoulder. */
  armL: Group;
  armR: Group;
  /** Elbows: bend about their own x axis (negative bends the paw forward). */
  elbowL: Group;
  elbowR: Group;
  /** The middle of each paw. A prop added here is held in that paw. */
  gripL: Group;
  gripR: Group;
  legL: Group;
  legR: Group;
  tail: Group;
  eyes: Group;
  shadow: Mesh;
  /** Where a held thing sits, in front of the chest, in the root's space. */
  hands: { x: number; y: number; z: number };
}

/** Shoulder to elbow and elbow to the middle of the paw, in model units. */
export const UPPER_ARM = 6.5;
export const FOREARM = 7;

/** About how tall Pip stands, ears included, in model units. */
export const FOX_HEIGHT = 74;

const WHITE = new Color('#fbf9ff');
const WHITE_SHADE = new Color('#e4ddf3');
/** How dark the deepest fold gets, as a share of the accent (linear light). */
const DEEPEN = 0.4;
/** Matte paper with a soft sheen along the folds. */
export const PAPER_ROUGHNESS = 0.7;

/** A soft round shadow, blurred at the edge, drawn once into a texture. */
function shadowTexture(track: Track) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(20,10,45,0.5)');
    grad.addColorStop(0.6, 'rgba(20,10,45,0.18)');
    grad.addColorStop(1, 'rgba(20,10,45,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return track(new CanvasTexture(c));
}

/** Move a geometry so its base sits on its origin (a hinge at one end). */
function hinged<T extends BufferGeometry>(g: T, length: number, down = false): T {
  g.translate(0, down ? -length / 2 : length / 2, 0);
  return g;
}

/**
 * Pip as a folded-paper fox, the same character as the flat drawing: a wide
 * head folded to a point at the chin, a white muzzle, tall pointed ears, a
 * tapered body with a white bib, and a big tail with a white tip. Every part
 * is a handful of flat facets (four-sided cones and twenty-sided eggs), so
 * each fold catches the light on its own and the whole fox is a few hundred
 * triangles. The origin is on the ground between the feet; Pip faces +z.
 */
export function buildFox(accent: Color, track: Track): Fox {
  const tint = (k: number) => accent.clone().lerp(WHITE, k);
  // Folds in shadow mix toward a deeper version of the same colour rather
  // than toward ink, so they stay as vivid as the 2D drawing's shading.
  const deepAccent = accent.clone().multiplyScalar(DEEPEN);
  const shade = (k: number) => accent.clone().lerp(deepAccent, k);
  const flat = (color: Color, side = false) =>
    track(
      new MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: PAPER_ROUGHNESS,
        side: side ? DoubleSide : FrontSide,
      }),
    );

  const base = flat(accent);
  const light = flat(tint(0.22));
  const dark = flat(shade(0.28));
  const shadeSide = flat(shade(0.14));
  const deep = flat(shade(0.5), true);
  const white = flat(WHITE);
  const whiteShade = flat(WHITE_SHADE);
  const ink = track(new MeshPhysicalMaterial({ color: '#140c2b', roughness: 0.2, clearcoat: 1 }));
  const glint = track(new MeshBasicMaterial({ color: '#ffffff' }));
  const blush = track(
    new MeshBasicMaterial({
      color: '#ff6b8b',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const shadowMap = shadowTexture(track);
  const shadowMat = track(
    new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
  );

  const add = (parent: Group, g: BufferGeometry, m: Material) => {
    const mesh = new Mesh(track(g), m);
    parent.add(mesh);
    return mesh;
  };
  const joint = (parent: Group, x: number, y: number, z = 0) => {
    const g = new Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const root = new Group();
  const body = joint(root, 0, 9);

  // Legs, hinged at the hip, with white paper feet.
  const legs = [-1, 1].map((side) => {
    const leg = joint(root, side * 5.5, 9);
    add(leg, hinged(new CylinderGeometry(3.4, 2.8, 8, 4), 8, true), side < 0 ? light : base);
    const foot = add(leg, new IcosahedronGeometry(3.4, 0), side < 0 ? white : whiteShade);
    foot.position.set(0, -8, 1.6);
    foot.scale.set(1, 0.55, 1.35);
    return leg;
  });

  // Tapered body, turned so a flat face points at the viewer.
  const torso = add(body, new CylinderGeometry(8, 12.5, 24, 4), base);
  torso.rotation.y = Math.PI / 4;
  torso.position.y = 12;
  torso.scale.z = 0.78;
  const bib = add(body, new OctahedronGeometry(5.5, 0), white);
  bib.position.set(0, 13, 6.6);
  bib.scale.set(0.9, 1.7, 0.35);

  // Tail out to the right and back, like the drawing, hinged at the rump.
  const tail = joint(body, 6, 3, -5);
  const tailCone = add(tail, hinged(new ConeGeometry(6.5, 30, 4), 30), dark);
  tailCone.rotation.y = Math.PI / 4;
  tailCone.scale.z = 0.7;
  const tip = add(tail, hinged(new ConeGeometry(3, 8, 4), 8), white);
  tip.position.y = 23;
  tip.rotation.y = Math.PI / 4;
  tail.rotation.set(-0.5, 0, -1.0);

  // Arms, hinged at the shoulder and the elbow, with white paws. Each paw has
  // a grip point where a held prop is attached, so it moves with the paw.
  const arms = [-1, 1].map((side) => {
    const arm = joint(body, side * 8.2, 21, 1);
    const sleeve = side < 0 ? light : base;
    add(arm, hinged(new CylinderGeometry(2.3, 2.5, UPPER_ARM, 4), UPPER_ARM, true), sleeve);
    const elbow = joint(arm, 0, -UPPER_ARM);
    add(elbow, hinged(new CylinderGeometry(2.5, 2.7, FOREARM, 4), FOREARM, true), sleeve);
    const paw = add(elbow, new IcosahedronGeometry(2.9, 0), white);
    paw.position.y = -FOREARM - 0.5;
    const grip = joint(elbow, 0, -FOREARM - 0.5, 0);
    return { arm, elbow, grip };
  });

  // Head: one sheet folded like the flat Pip's, wide at the brow and creased
  // down the middle to a white muzzle that ends in the nose.
  const head = joint(body, 0, 22, 1);
  const V = {
    fl: [-15, 24, 4],
    fr: [15, 24, 4],
    c: [0, 20, 9],
    cl: [-10, 11, 5],
    cr: [10, 11, 5],
    n: [0, 1, 10],
    bl: [-13, 23, -5],
    br: [13, 23, -5],
    k: [0, 4, -3],
  } as const;
  type P = keyof typeof V;
  const facets = (mat: Material, ...tris: [P, P, P][]) => {
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new Float32BufferAttribute(
        tris.flatMap((tri) => tri.flatMap((name) => [...V[name]])),
        3,
      ),
    );
    g.computeVertexNormals();
    return add(head, g, mat);
  };
  facets(light, ['fl', 'c', 'fr']);
  facets(base, ['fl', 'cl', 'c'], ['bl', 'fl', 'fr'], ['bl', 'fr', 'br']);
  facets(dark, ['fr', 'c', 'cr'], ['br', 'fr', 'cr'], ['br', 'cr', 'k'], ['bl', 'br', 'k']);
  facets(shadeSide, ['bl', 'cl', 'fl'], ['bl', 'k', 'cl']);
  facets(white, ['cl', 'n', 'c']);
  facets(whiteShade, ['cr', 'c', 'n'], ['cl', 'k', 'n'], ['cr', 'n', 'k']);
  const nose = add(head, new OctahedronGeometry(1.8, 0), ink);
  nose.position.set(0, 1.8, 10.2);
  nose.scale.set(1.3, 0.8, 0.8);

  // Eyes and blush sit on the two front folds, turned to face out of them.
  const eyes = joint(head, 0, 18.5, 0);
  const faceOut = new Vector3(-61, -10, 175).normalize();
  for (const side of [-1, 1]) {
    const out = faceOut.clone().setX(faceOut.x * side);
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), out);
    const eye = add(eyes, new SphereGeometry(2.1, 16, 12), ink);
    eye.position.set(side * 6.4, 0, 6.9);
    eye.quaternion.copy(turn);
    eye.scale.set(0.95, 1.15, 0.5);
    const dot = add(eyes, new SphereGeometry(0.65, 8, 6), glint);
    dot.position.set(side * 6.4 + 0.7, 0.9, 8);
    const cheek = add(head, new PlaneGeometry(3.4, 1.9), blush);
    cheek.position.set(side * 8.4, 13.2, 6);
    cheek.quaternion.copy(turn);
  }

  // Tall ears, hinged at their base so they can perk up, flatten and twitch.
  const ears = [-1, 1].map((side) => {
    const ear = joint(head, side * 9.5, 23, -0.5);
    const outer = add(ear, hinged(new ConeGeometry(5, 15, 4), 15), side < 0 ? base : dark);
    outer.rotation.y = Math.PI / 4;
    outer.scale.z = 0.55;
    const inner = add(ear, hinged(new ConeGeometry(2.7, 10, 3), 10), deep);
    inner.position.set(0, 1, 1.6);
    inner.scale.z = 0.4;
    ear.rotation.z = side * -0.32;
    return ear;
  });

  const shadow = new Mesh(track(new PlaneGeometry(44, 44)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.2;
  root.add(shadow);

  return {
    root,
    body,
    head,
    earL: ears[0] as Group,
    earR: ears[1] as Group,
    armL: (arms[0] as (typeof arms)[number]).arm,
    armR: (arms[1] as (typeof arms)[number]).arm,
    elbowL: (arms[0] as (typeof arms)[number]).elbow,
    elbowR: (arms[1] as (typeof arms)[number]).elbow,
    gripL: (arms[0] as (typeof arms)[number]).grip,
    gripR: (arms[1] as (typeof arms)[number]).grip,
    legL: legs[0] as Group,
    legR: legs[1] as Group,
    tail,
    eyes,
    shadow,
    hands: { x: 0, y: 24, z: 12 },
  };
}
