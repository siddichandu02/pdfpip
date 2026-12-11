import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { Track } from './fox';
import { isSoftware } from './gpu';
import { adaptiveDpr } from './quality';

export interface SceneStage {
  scene: Scene;
  track: Track;
  /** Starts the frame loop; `tick` gets seconds since start and since the last frame. */
  start: (tick: (t: number, dt: number) => void, onFirstFrame?: () => void) => void;
  dispose: () => void;
}

export function cssColor(name: string, fallback = '#7c5cff') {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return new Color(v || fallback);
}

/**
 * A transparent three.js canvas laid over a wait scene. The camera is set up
 * so that at z = 0 one unit is one unit of the scene's viewBox (y runs up, so
 * scene point (x, y) is world (x, -y, 0)); things nearer the viewer (z > 0)
 * grow a little, as they would. The loop only runs while the canvas is on
 * screen and the tab is visible. It draws at the screen's own density up to
 * 2x, stepping down if frames get slow (see quality.ts; 1x and about 24
 * frames a second where WebGL runs on the processor).
 * Throws if WebGL cannot start.
 */
export function createSceneStage(
  host: HTMLElement,
  width: number,
  height: number,
  pad: number,
  onLost: () => void,
): SceneStage {
  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const software = isSoftware(renderer);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  const minGap = software ? 1000 / 24 : 0;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
  host.appendChild(canvas);

  const disposables: { dispose: () => void }[] = [];
  const track: Track = (thing) => {
    disposables.push(thing);
    return thing;
  };

  const fov = 22;
  const dist = (height * (1 + 2 * pad)) / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
  const camera = new PerspectiveCamera(fov, width / height, 1, dist * 3);
  camera.position.set(width / 2, -height / 2, dist);
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x2a1f4d, 1.25));
  scene.add(new AmbientLight(0xffffff, 0.12));
  const sun = new DirectionalLight(0xffffff, 2.1);
  sun.position.set(width / 2 - 60, 90, dist);
  scene.add(sun);
  // A cool light from behind traces the folds' edges, as on the helpers.
  const rim = new DirectionalLight(cssColor('sky', '#4cc9f0'), 2.2);
  rim.position.set(width / 2 + 80, 40, -120);
  scene.add(rim);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (w > 0 && h > 0) renderer.setSize(w, h, false);
  };
  const quality = adaptiveDpr(window.devicePixelRatio, software, (dpr) => {
    renderer.setPixelRatio(dpr);
    resize();
  });
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let frame = 0;
  let running = false;
  let onScreen = true;
  let begun = 0;
  let last = 0;
  let drawn = 0;
  let told = false;
  let tick: ((t: number, dt: number) => void) | null = null;
  let first: (() => void) | undefined;

  const loop = (now: number) => {
    if (!running || !tick) return;
    frame = requestAnimationFrame(loop);
    if (minGap && now - drawn < minGap) return;
    if (last) quality.frame(now - last);
    drawn = now;
    if (!begun) begun = now;
    // After a pause the story carries on from where it was, without a jump.
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    tick((now - begun) / 1000, dt);
    renderer.render(scene, camera);
    if (!told) {
      told = true;
      first?.();
    }
  };

  const sync = () => {
    const want = !!tick && onScreen && !document.hidden;
    if (want && !running) {
      running = true;
      last = 0;
      frame = requestAnimationFrame(loop);
    } else if (!want && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
  };
  const io = new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    sync();
  });
  io.observe(host);
  document.addEventListener('visibilitychange', sync);

  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    scene,
    track,
    start(fn, onFirstFrame) {
      tick = fn;
      first = onFirstFrame;
      sync();
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', lost);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
