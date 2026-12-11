/*
 * Small 3D pieces shared by the wait scenes: page textures (the user's page
 * or ruled paper), a soft glow dot, particle clouds that the scene moves by
 * hand each frame (crumbs, flour, steam, sparkles), a repeatable random
 * number, Pip's paper chef's hat, canvas textures and a photo texture (the
 * user's picture or a drawn landscape). Everything goes through `track`, so
 * the stage frees it when the scene ends.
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
} from 'three';
import type { Fox, Track } from '../../../pip3d/fox';
import { crisp } from '../../../pip3d/look';

/** Page thumbnails are laid out on a 96 x 128 grid... */
const PAGE_W = 96;
const PAGE_H = 128;
/** ...and drawn at twice that, so they stay sharp on 2x screens. */
const PAGE_DENSITY = 2;

/** A canvas texture: plain paper with ruled lines, or the user's page on top of it. */
export function pageTexture(url: string | undefined, track: Track, tint: Color) {
  const c = document.createElement('canvas');
  c.width = PAGE_W * PAGE_DENSITY;
  c.height = PAGE_H * PAGE_DENSITY;
  const g = c.getContext('2d');
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  if (!g) return tex;
  g.scale(PAGE_DENSITY, PAGE_DENSITY);
  const paper = `#${tint.clone().lerp(new Color('#fbf9ff'), 0.8).getHexString()}`;
  g.fillStyle = paper;
  g.fillRect(0, 0, PAGE_W, PAGE_H);
  g.fillStyle = '#d6cfe8';
  for (let l = 0; l < 6; l++) g.fillRect(12, 18 + l * 17, l === 5 ? 40 : 72, 6);
  if (url) {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || PAGE_W;
      const ih = img.naturalHeight || PAGE_H;
      const scale = Math.max(PAGE_W / iw, PAGE_H / ih);
      const w = iw * scale;
      g.imageSmoothingQuality = 'high';
      g.fillStyle = paper;
      g.fillRect(0, 0, PAGE_W, PAGE_H);
      g.drawImage(img, (PAGE_W - w) / 2, 0, w, ih * scale);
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

/** A canvas texture of the given size, drawn by `draw`. */
export function canvasTexture(
  track: Track,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g);
  const tex = track(new CanvasTexture(c));
  crisp(tex);
  return { tex, canvas: c, g };
}

/**
 * The user's photo, cropped to fill a w x h pixel canvas, or a drawn
 * landscape (sky, sun in the accent, green hills) when there is none.
 */
export function photoTexture(
  track: Track,
  url: string | undefined,
  accent: Color,
  w: number,
  h: number,
) {
  const { tex, g } = canvasTexture(track, w, h, (ctx) => {
    ctx.fillStyle = `#${new Color('#4cc9f0').lerp(new Color('#f4f1ff'), 0.55).getHexString()}`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `#${accent.clone().lerp(new Color('#fbf9ff'), 0.15).getHexString()}`;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.3, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f8f6a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.quadraticCurveTo(w * 0.28, h * 0.42, w * 0.55, h * 0.72);
    ctx.quadraticCurveTo(w * 0.8, h * 0.95, w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#3ddc97';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.9);
    ctx.quadraticCurveTo(w * 0.4, h * 0.66, w, h * 0.86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
  });
  if (url && g) {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || w;
      const ih = img.naturalHeight || h;
      const scale = Math.max(w / iw, h / ih);
      g.drawImage(img, (w - iw * scale) / 2, (h - ih * scale) / 2, iw * scale, ih * scale);
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  return tex;
}
