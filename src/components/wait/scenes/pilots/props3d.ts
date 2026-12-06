/*
 * Small 3D pieces shared by the wait scenes: page textures (the user's page
 * or ruled paper), a soft glow dot, particle clouds that the scene moves by
 * hand each frame (crumbs, flour, steam, sparkles), a repeatable random
 * number and Pip's paper chef's hat. Everything goes through `track`, so the
 * stage frees it when the scene ends.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SRGBColorSpace,
} from 'three';
import type { Fox, Track } from '../../../pip3d/fox';

/** A canvas texture: plain paper with ruled lines, or the user's page on top of it. */
export function pageTexture(url: string | undefined, track: Track, tint: Color) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 128;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (!g) return tex;
  const paper = `#${tint.clone().lerp(new Color('#fbf9ff'), 0.8).getHexString()}`;
  g.fillStyle = paper;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#d6cfe8';
  for (let l = 0; l < 6; l++) g.fillRect(12, 18 + l * 17, l === 5 ? 40 : 72, 6);
  if (url) {
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(
        c.width / (img.naturalWidth || c.width),
        c.height / (img.naturalHeight || c.height),
      );
      const w = (img.naturalWidth || c.width) * scale;
      g.fillStyle = paper;
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (c.width - w) / 2, 0, w, (img.naturalHeight || c.height) * scale);
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  return tex;
}

/** A soft round dot for glints and sparkles. */
export function dotTexture(track: Track) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  }
  return track(new CanvasTexture(c));
}

/** A paper chef's hat sitting between Pip's ears. */
export function buildChefHat(fox: Fox, track: Track) {
  const paper = track(
    new MeshStandardMaterial({ color: '#fbf9ff', roughness: 0.8, flatShading: true }),
  );
  const hat = new Group();
  const band = new Mesh(track(new CylinderGeometry(6.2, 6.6, 5, 8)), paper);
  band.position.y = 2.5;
  hat.add(band);
  [
    [0, 8.5, 0, 6],
    [-4, 7.5, 0, 4.4],
    [4, 7.5, 0, 4.4],
    [0, 7.5, 3.2, 4.2],
  ].forEach(([x = 0, y = 0, z = 0, r = 1]) => {
    const puff = new Mesh(track(new IcosahedronGeometry(r, 0)), paper);
    puff.position.set(x, y, z);
    hat.add(puff);
  });
  hat.position.set(0, 24.5, -0.5);
  hat.rotation.z = -0.12;
  hat.name = 'chef-hat';
  fox.head.add(hat);
  return hat;
}

/** Points that fly along a path each frame: crumbs, steam and sparkles all use this. */
export function buildPoints(
  count: number,
  size: number,
  color: Color,
  track: Track,
  glow: boolean,
) {
  const positions = new Float32Array(count * 3);
  const geo = track(new BufferGeometry());
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  const mat = track(
    new PointsMaterial({
      size,
      color,
      transparent: true,
      depthWrite: false,
      ...(glow ? { blending: AdditiveBlending, map: dotTexture(track) } : {}),
    }),
  );
  const points = new Points(geo, mat);
  points.renderOrder = 4;
  return {
    points,
    mat,
    set(i: number, x: number, y: number, z: number) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    },
    done() {
      (geo.attributes.position as BufferAttribute).needsUpdate = true;
    },
  };
}

/** A repeatable random number in 0..1 from an index. */
export const hash = (i: number) => {
  const s = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
};
