import type { Mesh, Object3D } from 'three';
import type { IdleScene, Mood, Reaction } from '../heroPip';
import { HANDS, bump, easeInOut, easeOut, seg } from './pose';
import type { Props } from './props';

/** Pseudo-random but fixed per index, so a game looks the same every time it plays. */
const jitter = (i: number, k = 1) => (((Math.sin(i * 91.7 + k * 13.1) * 43758.5453) % 1) + 1) % 1;

const show = (o: Object3D, x: number, y: number, z: number) => {
  o.visible = true;
  o.position.set(x, y, z);
  o.rotation.set(0, 0, 0);
  o.scale.setScalar(1);
};

const FLAT = -Math.PI / 2;

export interface Room {
  /** The card's left and right edges, in Pip's model units from its feet. */
  left: number;
  right: number;
}

/** Hide everything, then bring out what this moment needs. */
export function placeProps(
  props: Props,
  mood: Mood,
  scene: IdleScene,
  reaction: Reaction | null,
  t: number,
  still: boolean,
  room: Room,
) {
  const { pages, plane, booklet, ball, tray, caught, confetti } = props;
  for (const o of [...pages, plane, booklet.root, ball, tray, caught, ...confetti]) {
    o.visible = false;
  }

  if (mood === 'drag') {
    show(tray, HANDS.x - 1, HANDS.y - 1, HANDS.z + 2);
    tray.rotation.set(0.25, -0.2, 0);
    return;
  }
  if (mood === 'caught') {
    // Falls from above into the paws, then held up so the page shows.
    const fall = still ? 1 : easeOut(seg(t, 0, 0.45));
    show(caught, HANDS.x + 2, HANDS.y + 4 + 50 * (1 - fall), HANDS.z + 1);
    caught.rotation.set(-0.12, -0.15, still ? 0 : (1 - fall) * 2.4);
    return;
  }
  if (mood === 'react' && reaction === 'confetti' && !still) {
    confetti.forEach((bit, i) => {
      const a = jitter(i) * Math.PI * 2;
      const v = 26 + jitter(i, 2) * 30;
      const k = Math.min(t, 1.2);
      show(
        bit,
        Math.cos(a) * v * 0.7 * k,
        58 + Math.abs(Math.sin(a)) * v * k - 40 * k * k,
        Math.sin(a) * 8 * k + 6,
      );
      bit.rotation.set(t * (4 + i), t * (3 + (i % 5)), t * 6);
      bit.scale.setScalar(1 - seg(t, 0.9, 1.2));
    });
    return;
  }
  if (mood !== 'idle' || still) return;

  switch (scene) {
    case 'tower':
      return tower(pages, t);
    case 'airplane':
      return airplane(pages[0] as Mesh, plane, t, room);
    case 'booklet':
      return bookletScene(booklet, t);
    case 'juggle':
      return juggle(pages, t);
    case 'kick':
      return kick(ball, t, room);
    case 'nap':
      return nap(pages, t);
  }
}

function tower(pages: Mesh[], t: number) {
  const stackX = 30;
  const wobble = seg(t, 3.2, 5.6);
  for (let i = 0; i < 6; i++) {
    const page = pages[i];
    if (!page) continue;
    const land = 0.6 + i * 0.8;
    const pick = land - 0.5;
    if (t < pick) continue;
    const tx = stackX + (jitter(i) - 0.5) * 3;
    const tz = (jitter(i, 3) - 0.5) * 3;
    const ty = 0.5 + i * 0.9;
    if (t < land) {
      // From the paw, over in an arc, settling flat on top.
      const k = easeInOut(seg(t, pick, land));
      show(
        page,
        14 + (tx - 14) * k,
        22 + (ty - 22) * k + 10 * Math.sin(Math.PI * k),
        8 + (tz - 8) * k,
      );
      page.rotation.set(FLAT * k, 0, (jitter(i, 5) - 0.5) * 0.8 * k);
      continue;
    }
    const sway = Math.sin(t * 7) * wobble * i * 0.5;
    show(page, tx + sway, ty, tz);
    page.rotation.set(FLAT, 0, (jitter(i, 5) - 0.5) * 0.8 + sway * 0.04);
    if (t > 5.6) {
      // Topples to the right, each page sliding further, then fades away.
      const k = seg(t, 5.6, 6.5);
      page.position.x += k * k * (8 + i * 5);
      page.position.y = Math.max(0.3 + i * 0.05, ty - k * k * i * 0.9);
      page.rotation.z += k * (0.5 + i * 0.3);
      page.rotation.x = FLAT + k * 0.25 * (i % 2 ? 1 : -1);
      page.scale.setScalar(1 - seg(t, 6.4, 6.9));
    }
  }
}

function airplane(sheet: Mesh, plane: Object3D, t: number, room: Room) {
  if (t < 2.0) {
    // A sheet held up, then folded: it narrows and turns as the plane appears.
    const fold = seg(t, 1.2, 2.0);
    if (fold < 0.6) {
      show(sheet, HANDS.x, HANDS.y + 1, HANDS.z);
      sheet.rotation.set(-0.2, 0, fold * Math.PI * 0.6);
      sheet.scale.set(1 - 0.6 * fold, 1 - fold, 1);
    }
    if (fold > 0.4) {
      show(plane, HANDS.x, HANDS.y + 1, HANDS.z);
      plane.rotation.set(0, Math.PI, 0);
      plane.scale.setScalar(seg(fold, 0.4, 1));
    }
    return;
  }
  if (t < 2.65) {
    // Up by the ear, nose to the left, ready to throw.
    show(plane, 15, 46, 3);
    plane.rotation.set(0.1, Math.PI, -0.25);
    return;
  }
  const k = seg(t, 2.65, 4.6);
  if (k >= 1) return;
  const e = easeInOut(k);
  const x = 15 + (room.left - 25 - 15) * e;
  const y = 46 + 16 * Math.sin(Math.PI * k) - 14 * k;
  show(plane, x, y, 3 + 12 * k);
  plane.rotation.set(Math.sin(k * 9) * 0.35, Math.PI, -0.25 + 0.4 * Math.cos(Math.PI * k));
}

function bookletScene(b: Props['booklet'], t: number) {
  show(b.root, HANDS.x, HANDS.y + 2, HANDS.z + 1);
  b.root.rotation.set(1.15, 0, 0);
  b.root.scale.setScalar(0.85);
  const close = easeInOut(seg(t, 5.0, 5.6));
  b.left.rotation.z = -Math.PI * close;
  b.right.rotation.z = 0;
  // A page turns right to left about once a second.
  const p = t < 0.5 ? 0 : seg((t - 0.5) % 1.0, 0, 0.7);
  b.flip.rotation.z = Math.PI * easeInOut(p);
  // The turning page tucks away as the book shuts.
  b.flip.visible = close === 0;
}

function juggle(pages: Mesh[], t: number) {
  const T = 1.5;
  const enter = easeOut(seg(t, 0, 0.4));
  for (let j = 0; j < 3; j++) {
    const page = pages[j];
    if (!page) continue;
    const p = (t / T + j / 3) % 1;
    let x: number;
    let y: number;
    if (p < 0.75) {
      const k = p / 0.75;
      x = -10 + 20 * k;
      y = 26 + 40 * Math.sin(Math.PI * k);
    } else {
      const k = (p - 0.75) / 0.25;
      x = 10 - 20 * k;
      y = 26 - 2 * Math.sin(Math.PI * k);
    }
    show(page, x, y, HANDS.z + 2);
    page.rotation.set(-0.1, 0, p * Math.PI * 2 * (j % 2 ? -1 : 1));
    page.scale.setScalar(0.75 * enter);
  }
}

function kick(ball: Mesh, t: number, room: Room) {
  const r = 3.6;
  if (t < 1.55) {
    // Rolls in from the right and stops at Pip's foot.
    const k = easeOut(seg(t, 0, 1.4));
    const x = room.right + 8 + (11 - room.right - 8) * k;
    show(ball, x, r, 4);
    ball.rotation.set(0, 0, (room.right - x) / r);
    return;
  }
  const k = seg(t, 1.55, 3.7);
  if (k >= 1) return;
  // Kicked away to the left across the card, bouncing as it goes.
  const x = 11 + (room.left - 20 - 11) * k;
  const hop = Math.abs(Math.sin(Math.PI * k * 2.4)) * 30 * (1 - 0.65 * k);
  show(ball, x, r + hop, 4 + 8 * k);
  ball.rotation.set(t * 3, 0, t * 9);
}

function nap(pages: Mesh[], t: number) {
  // A soft pile of pages to sleep on, gone again once Pip is up.
  const out = 1 - seg(t, 7.4, 7.9);
  const inn = easeOut(seg(t, 0, 0.5));
  for (let i = 0; i < 3; i++) {
    const page = pages[i];
    if (!page) continue;
    show(page, (jitter(i, 7) - 0.5) * 8, 0.4 + i * 0.5, 2 + (jitter(i, 9) - 0.5) * 4);
    page.rotation.set(FLAT, 0, (jitter(i, 4) - 0.5) * 1.2);
    page.scale.setScalar(1.25 * inn * out);
  }
  // Two little paper z's drift up while asleep.
  for (let z = 0; z < 2; z++) {
    const page = pages[3 + z];
    if (!page) continue;
    const c = ((t - 1.2 - z * 1.1) % 2.2) / 2.2;
    if (t < 1.2 + z * 1.1 || t > 6.4) continue;
    show(page, 12 + c * 10, 44 + c * 18, 2);
    page.rotation.set(0, 0, 0.4 * Math.sin(c * 6));
    page.scale.setScalar(0.32 * bump(c, 0, 1));
  }
}
