/*
 * The merge scene's glass jar in 3D: a tall cylinder with a short neck and a
 * thick rim, coloured liquid whose surface moves (slosh, a swirl pulled by
 * the spoon, ripples where the handle cuts it and splashes where pages land),
 * bubbles that wobble up and pop, and warm glowing specks rising like heat.
 * merge3d.ts places it, moves Pip and the pages, and calls `update` each frame.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';
import type { Track } from '../../../pip3d/fox';
import { BELLY_R, JAR_3D as JAR, MOUTH_R, NECK_DROP, waveAt } from './mergePlan';

/** Glass wall thickness, in scene units. */
const WALL = 2.2;
/** Inner radius the liquid fills. */
const INNER_R = BELLY_R - WALL;
const BUBBLES = 14;
const EMBERS = 36;
/** Splash rings that can be spreading at once. */
const SPLASHES = 4;

/** A soft round dot, drawn once, for the glowing specks. */
function glowDot(track: Track) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  }
  return track(new CanvasTexture(c));
}

/** A small repeatable random number from an index, so the bubbles look scattered but never jump. */
const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface JarColors {
  /** The tool's accent: the liquid starts this colour. */
  accent: Color;
  /** The colour the liquid turns as pages dissolve into it. */
  turn: Color;
  /** The warm glow of the rising specks. */
  heat: Color;
}

export interface JarFrame {
  t: number;
  dt: number;
  /** Scene y of the liquid's resting surface. */
  surface: number;
  /** How hard the liquid is being stirred, 0 to 1 (0 once the spoon is out). */
  stir: number;
  /** Where the spoon's handle cuts the surface, relative to the jar's middle. */
  spoon: { x: number; z: number };
  /** Liquid colour, 0 = accent, 1 = fully turned. */
  blend: number;
  /** Extra glow, 0 to 1 (the finale flashes). */
  flash: number;
  /** Show bubbles and specks. */
  busy: boolean;
}

export interface Jar3D {
  /** The whole jar, origin at the middle of its base (scene x = cx, y = 0 in its own space). */
  group: Group;
  /** Scene y of the rim's top. */
  rimY: number;
  /** Start a splash ring at (x, z) relative to the jar's middle, e.g. where a page lands. */
  splash: (x: number, z: number, t: number) => void;
  update: (frame: JarFrame) => void;
}

/** The glass's outline from the base round to the rim, for a lathe. */
function glassProfile(r: number, inset: number) {
  const top = -JAR.mouth;
  const bottom = -JAR.bottom;
  return [
    [0, bottom + inset],
    [r - 8, bottom + inset],
    [r - 2, bottom + 2 + inset],
    [r, bottom + 8],
    [r, top - NECK_DROP - 4],
    [r - 4, top - NECK_DROP + 4],
    [MOUTH_R - inset + 6, top - 7],
    [MOUTH_R - inset, top - 3],
    [MOUTH_R - inset, top],
  ].map(([x, y]) => new Vector2(x, y));
}

/** Builds the jar. Everything is created once; `update` only moves and recolours. */
export function buildJar3D(colors: JarColors, track: Track): Jar3D {
  const group = new Group();
  const top = -JAR.mouth;
  const bottom = -JAR.bottom;

  // Glass: an outer skin drawn from both sides (so the back wall shows through
  // the front) and a slightly darker inner skin that reads as the wall's thickness.
  const outer = new Mesh(
    track(new LatheGeometry(glassProfile(BELLY_R, 0), 40)),
    track(
      new MeshPhysicalMaterial({
        color: '#e6f4ff',
        transparent: true,
        opacity: 0.2,
        roughness: 0.04,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        specularIntensity: 1,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  outer.renderOrder = 5;
  const inner = new Mesh(
    track(new LatheGeometry(glassProfile(BELLY_R - WALL, WALL), 40)),
    track(
      new MeshStandardMaterial({
        color: '#bcd9f2',
        transparent: true,
        opacity: 0.1,
        roughness: 0.1,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  inner.renderOrder = 4;
  group.add(inner, outer);

  // A thick base, like real jar glass, catching the liquid's colour.
  const base = new Mesh(
    track(new CylinderGeometry(BELLY_R - 3, BELLY_R - 6, 5, 40)),
    track(
      new MeshStandardMaterial({
        color: colors.accent.clone().lerp(new Color('#ffffff'), 0.55),
        transparent: true,
        opacity: 0.4,
        roughness: 0.1,
        depthWrite: false,
      }),
    ),
  );
  base.position.y = bottom + 2.5;
  base.renderOrder = 4;
  group.add(base);

  // Bright streaks: a long one down the front left, a short one on the right,
  // and a curve on the shoulder. These sell "glass" more than the material does.
  const streak = track(
    new MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }),
  );
  [
    { w: 3.2, h: 70, x: -0.62, y: bottom + 54, rot: -0.62, o: 0.42 },
    { w: 1.4, h: 52, x: -0.47, y: bottom + 50, rot: -0.45, o: 0.25 },
    { w: 2, h: 26, x: 0.7, y: bottom + 30, rot: 0.75, o: 0.22 },
  ].forEach((s) => {
    const m = new Mesh(track(new PlaneGeometry(s.w, s.h)), streak.clone());
    track(m.material);
    m.material.opacity = s.o;
    const a = Math.asin(s.x);
    m.position.set(Math.sin(a) * (BELLY_R + 0.4), s.y, Math.cos(a) * (BELLY_R + 0.4));
    m.rotation.y = s.rot;
    m.renderOrder = 6;
    group.add(m);
  });
  const shoulder = new Mesh(
    track(new TorusGeometry(BELLY_R - 3, 0.9, 4, 24, Math.PI * 0.45)),
    streak.clone(),
  );
  track(shoulder.material);
  shoulder.material.opacity = 0.35;
  shoulder.rotation.set(Math.PI / 2 - 0.35, 0, Math.PI * 0.62);
  shoulder.position.y = top - NECK_DROP + 1;
  shoulder.renderOrder = 6;
  group.add(shoulder);

  // The rim: a fat glass lip.
  const rim = new Mesh(
    track(new TorusGeometry(MOUTH_R + 0.6, 2.4, 8, 32)),
    track(
      new MeshPhysicalMaterial({
        color: '#f2f8ff',
        transparent: true,
        opacity: 0.6,
        roughness: 0.08,
        clearcoat: 1,
        depthWrite: false,
      }),
    ),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = top;
  rim.renderOrder = 6;
  group.add(rim);

  // The liquid: a column up to the resting surface, then a lid whose vertices
  // follow waveAt every frame. Both glow a little so the jar reads as warm.
  const liquidMat = track(
    new MeshStandardMaterial({
      color: colors.accent.clone(),
      emissive: colors.accent.clone(),
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.5,
      roughness: 0.25,
      depthWrite: false,
    }),
  );
  const column = new Mesh(
    track(new CylinderGeometry(INNER_R, INNER_R - 3, 1, 40, 1, true)),
    liquidMat,
  );
  column.renderOrder = 2;
  group.add(column);
  // The deep part glows warmer, like the heat comes from below.
  const core = new Mesh(
    track(new CylinderGeometry(INNER_R - 6, INNER_R - 9, 1, 24)),
    track(
      new MeshBasicMaterial({
        color: colors.heat.clone(),
        transparent: true,
        opacity: 0.16,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  core.renderOrder = 2;
  group.add(core);

  const surfaceGeo = track(new RingGeometry(0.01, INNER_R, 40, 9));
  surfaceGeo.rotateX(-Math.PI / 2);
  const pos = surfaceGeo.getAttribute('position') as BufferAttribute;
  const rest = Float32Array.from(pos.array);
  const surfaceMat = track(
    new MeshPhysicalMaterial({
      color: colors.accent.clone().lerp(new Color('#ffffff'), 0.25),
      emissive: colors.accent.clone(),
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      clearcoat: 1,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  const surface = new Mesh(surfaceGeo, surfaceMat);
  surface.renderOrder = 3;
  group.add(surface);
  // A thin bright line where the liquid meets the glass.
  const meniscus = new Mesh(
    track(new TorusGeometry(INNER_R - 0.3, 0.55, 4, 40)),
    track(
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    ),
  );
  meniscus.rotation.x = Math.PI / 2;
  meniscus.renderOrder = 3;
  group.add(meniscus);

  // Bubbles: little glassy spheres that rise in a wobble and pop at the top.
  const bubbleMat = track(
    new MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.8,
      roughness: 0.05,
      clearcoat: 1,
      depthWrite: false,
    }),
  );
  const bubbleGeo = track(new SphereGeometry(1, 10, 8));
  const bubbles = Array.from({ length: BUBBLES }, (_, i) => {
    const b = new Mesh(bubbleGeo, bubbleMat);
    b.renderOrder = 2;
    group.add(b);
    return {
      mesh: b,
      speed: 0.28 + hash(i) * 0.3,
      size: 1.1 + hash(i + 40) * 1.6,
      phase: hash(i + 80),
    };
  });

  // Embers: warm specks that drift up faster than the bubbles and flicker.
  const emberPos = new Float32Array(EMBERS * 3);
  const emberCol = new Float32Array(EMBERS * 3);
  const emberGeo = track(new BufferGeometry());
  emberGeo.setAttribute('position', new BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new BufferAttribute(emberCol, 3));
  const embers = new Points(
    emberGeo,
    track(
      new PointsMaterial({
        size: 5.6,
        map: glowDot(track),
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  embers.renderOrder = 3;
  group.add(embers);

  // Splash rings on the surface where pages land.
  const ringMat = track(
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const splashes = Array.from({ length: SPLASHES }, () => {
    const m = new Mesh(track(new RingGeometry(0.8, 1.4, 24)), ringMat.clone());
    track(m.material);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 3;
    group.add(m);
    return { mesh: m, x: 0, z: 0, at: -10 };
  });
  let nextSplash = 0;

  const tint = new Color();
  const warm = new Color();

  return {
    group,
    rimY: JAR.mouth,
    splash(x, z, t) {
      const s = splashes[nextSplash++ % SPLASHES];
      if (!s) return;
      s.x = x;
      s.z = z;
      s.at = t;
    },
    update({ t, surface: restY, stir, spoon, blend, flash, busy }) {
      const level = -restY;
      const depth = level - (bottom + 4);
      column.scale.y = depth;
      column.position.y = bottom + 4 + depth / 2;
      core.scale.y = depth * 0.7;
      core.position.y = bottom + 4 + depth * 0.35;
      (core.material as MeshBasicMaterial).opacity = 0.14 + 0.05 * Math.sin(t * 3) + flash * 0.3;

      // Colour turns from the accent toward `turn` as pages dissolve, and flashes in the finale.
      tint.copy(colors.accent).lerp(colors.turn, blend * 0.75);
      liquidMat.color.copy(tint);
      liquidMat.emissive.copy(tint);
      liquidMat.emissiveIntensity = 0.28 + flash * 0.9;
      surfaceMat.color.copy(tint).lerp(warm.set('#ffffff'), 0.22);
      surfaceMat.emissive.copy(tint);
      surfaceMat.emissiveIntensity = 0.3 + flash * 1.1;

      // Move the lid's vertices: waves plus any spreading splash.
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3] ?? 0;
        const z = rest[i * 3 + 2] ?? 0;
        let h = waveAt(x, z, t, stir, spoon);
        for (const s of splashes) {
          const age = t - s.at;
          if (age < 0 || age > 1.2) continue;
          const d = Math.hypot(x - s.x, z - s.z);
          h += Math.sin(d * 0.8 - age * 14) * Math.exp(-d * 0.12) * 2.2 * (1 - age / 1.2);
        }
        // Pin the edge to the glass so the lid never pulls away from the column.
        const edge = Math.hypot(x, z) / INNER_R;
        pos.setY(i, level + h * (1 - edge ** 6));
      }
      pos.needsUpdate = true;
      surfaceGeo.computeVertexNormals();
      meniscus.position.y = level + 0.4;

      for (const s of splashes) {
        const age = t - s.at;
        s.mesh.visible = age >= 0 && age < 0.9;
        if (!s.mesh.visible) continue;
        const k = age / 0.9;
        s.mesh.position.set(s.x, level + 1.2, s.z);
        s.mesh.scale.setScalar(1 + k * 9);
        (s.mesh.material as MeshBasicMaterial).opacity = 0.7 * (1 - k);
      }

      bubbles.forEach((b, i) => {
        b.mesh.visible = busy;
        if (!busy) return;
        const k = (t * b.speed + b.phase) % 1;
        const angle = hash(i + 7) * Math.PI * 2 + t * 0.6 * stir;
        const r = (0.2 + hash(i + 3) * 0.7) * (INNER_R - 4);
        const y = bottom + 6 + k * (level - bottom - 6);
        b.mesh.position.set(
          Math.cos(angle) * r + Math.sin(t * 5 + i) * 1.2,
          y,
          Math.sin(angle) * r,
        );
        // Grow as they rise, then pop just under the surface.
        const pop = k > 0.94 ? 1 + (k - 0.94) * 30 : 1;
        b.mesh.scale.setScalar(b.size * (0.5 + k * 0.7) * pop);
      });

      embers.visible = busy || flash > 0;
      for (let i = 0; i < EMBERS; i++) {
        const speed = 0.35 + hash(i + 200) * 0.4;
        const k = (t * speed + hash(i + 300)) % 1;
        const a = hash(i + 400) * Math.PI * 2 + t * (0.8 + stir);
        const r = hash(i + 500) * (INNER_R - 5);
        emberPos[i * 3] = Math.cos(a) * r;
        emberPos[i * 3 + 1] = bottom + 5 + k * (level - bottom - 4);
        emberPos[i * 3 + 2] = Math.sin(a) * r;
        // Flicker, and fade in at the bottom and out at the top.
        const glow =
          (0.55 + 0.45 * Math.sin(t * 9 + i * 1.7)) * Math.sin(k * Math.PI) * (0.8 + flash);
        warm.copy(colors.heat).lerp(tint, hash(i + 600) * 0.5);
        emberCol[i * 3] = warm.r * glow;
        emberCol[i * 3 + 1] = warm.g * glow;
        emberCol[i * 3 + 2] = warm.b * glow;
      }
      (emberGeo.attributes.position as BufferAttribute).needsUpdate = true;
      (emberGeo.attributes.color as BufferAttribute).needsUpdate = true;
    },
  };
}
