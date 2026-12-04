import { useEffect, useRef, type RefObject } from 'react';
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from 'three';
import type { IdleScene, Mood, Reaction } from '../heroPip';
import { FOX_HEIGHT, buildFox, type Track } from '../../pip3d/fox';
import { placeProps } from './place';
import { SMOOTHED, poseFor, type Look, type Pose, restPose } from './pose';
import { buildProps } from './props';

export interface HeroPip3DProps {
  /** The box on the card Pip stands in. The canvas covers the whole card so thrown things can fly across it. */
  stage: RefObject<HTMLElement | null>;
  mood: Mood;
  scene: IdleScene;
  /** Changes whenever a game starts over. */
  take: number;
  reaction: Reaction | null;
  still: boolean;
  /** First page or photo of a dropped file, for the sheet Pip catches. */
  picture: string | null;
  onReady?: () => void;
  onFail?: () => void;
}

/** Sharp enough on a phone without drawing four times the pixels. */
const MAX_DPR = 1.5;
/** How far the head turns toward the pointer, at most. */
const MAX_YAW = 0.75;
const MAX_PITCH = 0.4;

function cssColor(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return new Color(v || fallback);
}

/**
 * Pip in real 3D on the home page's drop card: a low-poly folded-paper fox
 * that plays with pages while nobody needs it, turns to the pointer, holds out
 * a tray for a dragged file and catches it on drop. Drawn on a transparent
 * canvas behind the card's text, sized to the card; it only draws while the
 * card is on screen and the tab is visible.
 */
export default function HeroPip3D(props: HeroPip3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const setPicture = useRef<(url: string | null) => void>(() => {});

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      latest.current.onFail?.();
      return;
    }
    // Without a graphics chip the browser draws WebGL on the processor. Pip
    // still plays there, at full size but fewer pixels and frames, so the
    // rest of the page stays quick.
    const software = isSoftware(renderer);
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, MAX_DPR));
    const minGap = software ? 1000 / 24 : 0;
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = NeutralToneMapping;
    const canvas = renderer.domElement;
    Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
    el.appendChild(canvas);

    const disposables: { dispose: () => void }[] = [];
    const track: Track = (thing) => {
      disposables.push(thing);
      return thing;
    };

    const colors = {
      coral: cssColor('coral', '#ff6b8b'),
      violet: cssColor('violet', '#7c5cff'),
      mint: cssColor('mint', '#3ddc97'),
      sunshine: cssColor('sunshine', '#ffc857'),
      sky: cssColor('sky', '#4cc9f0'),
    };
    const fox = buildFox(colors.coral, track);
    const things = buildProps(colors, track);

    // Pip and its props share one frame: feet on the stage floor, model units scaled to fit.
    const world = new Group();
    world.add(fox.root);
    for (const o of [
      ...things.pages,
      things.plane,
      things.booklet.root,
      things.ball,
      things.tray,
      things.caught,
      ...things.confetti,
    ]) {
      world.add(o);
    }
    const scene = new Scene();
    scene.add(world);
    scene.add(new HemisphereLight(0xffffff, 0x2a1f4d, 1.3));
    scene.add(new AmbientLight(0xffffff, 0.12));
    const sun = new DirectionalLight(0xffffff, 2.2);
    scene.add(sun);
    const rim = new DirectionalLight(colors.sky, 2.0);
    scene.add(rim);

    const camera = new PerspectiveCamera(24, 1, 1, 10_000);
    let W = 0;
    let H = 0;
    const resize = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      if (!W || !H) return;
      renderer.setSize(W, H, false);
      // One model unit at z = 0 is one CSS pixel; y runs up, so screen y sits at -y.
      const dist = H / 2 / Math.tan((12 * Math.PI) / 180);
      camera.aspect = W / H;
      camera.far = dist * 4;
      camera.position.set(W / 2, -H / 2, dist);
      camera.updateProjectionMatrix();
      sun.position.set(W * 0.2, 200, dist);
      rim.position.set(W, 60, -300);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Where Pip should look: the mouse, or the focused control for keyboard users.
    let target: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') target = { x: e.clientX, y: e.clientY };
    };
    const onFocus = (e: FocusEvent) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      try {
        if (!t.matches(':focus-visible')) return;
      } catch {
        return;
      }
      const r = t.getBoundingClientRect();
      target = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const onLeave = () => {
      target = null;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('focusin', onFocus);
    document.documentElement.addEventListener('pointerleave', onLeave);

    // Swap the caught sheet's picture for the dropped file's first page.
    let picture: Texture | null = null;
    let pictureUrl: string | null = null;
    setPicture.current = (url) => {
      if (url === pictureUrl) return;
      pictureUrl = url;
      picture?.dispose();
      picture = null;
      things.setCaughtPicture(null);
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        if (pictureUrl !== url) return;
        picture = new Texture(img);
        picture.colorSpace = SRGBColorSpace;
        picture.needsUpdate = true;
        things.setCaughtPicture(picture);
      };
      img.src = url;
    };
    setPicture.current(latest.current.picture);

    const joints: Pose = restPose();
    let key = '';
    let since = 0;
    let last = 0;
    let told = false;
    let frame = 0;
    let onScreen = true;
    let running = false;

    const tick = (now: number) => {
      frame = 0;
      if (minGap && last && now - last < minGap) {
        if (running) frame = requestAnimationFrame(tick);
        return;
      }
      const { mood, scene: game, take, reaction, still, stage } = latest.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const k = `${mood}:${game}:${take}:${reaction ?? ''}:${still}`;
      if (k !== key) {
        key = k;
        since = now;
      }
      const t = (now - since) / 1000;
      const clock = now / 1000;

      const box = el.getBoundingClientRect();
      const spot = stage.current?.getBoundingClientRect();
      const visible = !!spot && spot.width > 0 && spot.height > 0 && box.width > 0;
      world.visible = visible;

      if (visible && spot) {
        // Fit Pip to its stage: about two thirds of its height, feet near the bottom.
        const s = Math.min((spot.height * 0.8) / FOX_HEIGHT, (spot.width * 0.7) / 48);
        const sx = spot.left - box.left + spot.width / 2;
        const sy = spot.bottom - box.top - spot.height * 0.1;
        world.position.set(sx, -sy, 0);
        world.scale.setScalar(s);
        world.rotation.x = 0.14;
        const room = { left: -sx / s, right: (W - sx) / s };

        let look: Look = { yaw: 0, pitch: 0 };
        if (target) {
          const hx = box.left + sx;
          const hy = box.top + sy - 52 * s;
          look = {
            yaw: Math.max(-MAX_YAW, Math.min(MAX_YAW, Math.atan2(target.x - hx, 280))),
            pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.atan2(target.y - hy, 280))),
          };
        }

        const goal = poseFor(mood, game, reaction, t, clock, look, still);
        const ease = 1 - Math.exp(-dt * (still ? 6 : 14));
        for (const name of Object.keys(goal) as (keyof Pose)[]) {
          joints[name] =
            SMOOTHED.includes(name) && dt > 0
              ? joints[name] + (goal[name] - joints[name]) * ease
              : goal[name];
        }
        // Keep eyes snappy so blinks read as blinks.
        joints.eyes = goal.eyes;
        apply(fox, joints);
        placeProps(things, mood, game, reaction, t, still, room);
      }

      renderer.render(scene, camera);
      if (!told && visible) {
        told = true;
        latest.current.onReady?.();
      }
      if (running) frame = requestAnimationFrame(tick);
    };

    const sync = () => {
      const want = onScreen && !document.hidden;
      if (want && !running) {
        running = true;
        last = 0;
        frame = requestAnimationFrame(tick);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    sync();

    const onLost = (e: Event) => {
      e.preventDefault();
      latest.current.onFail?.();
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('focusin', onFocus);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      picture?.dispose();
      setPicture.current = () => {};
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    setPicture.current(props.picture);
  }, [props.picture]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      data-testid="hero-pip-3d"
      className="pointer-events-none absolute inset-0"
    />
  );
}

/** Whether WebGL is drawn on the processor (SwiftShader, llvmpipe and the like). */
function isSoftware(renderer: WebGLRenderer) {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
      info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    return /swiftshader|llvmpipe|software|softpipe|basic render/i.test(name);
  } catch {
    return false;
  }
}

function apply(fox: ReturnType<typeof buildFox>, p: Pose) {
  fox.root.position.y = p.lift;
  fox.root.rotation.set(0, p.yaw + p.spin, p.leanZ);
  fox.root.scale.set(1 / Math.sqrt(p.squash), p.squash, 1 / Math.sqrt(p.squash));
  // The shadow stays on the ground and shrinks as Pip leaves it.
  fox.shadow.position.y = -p.lift / p.squash + 0.2;
  fox.shadow.scale.setScalar(Math.max(0.4, 1 - p.lift / 30));
  fox.body.position.y = 9 - p.sit;
  fox.legL.position.y = 9 - p.sit;
  fox.legR.position.y = 9 - p.sit;
  fox.head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
  fox.earL.rotation.set(p.earTip, 0, 0.32 + p.earL);
  fox.earR.rotation.set(p.earTip, 0, -(0.32 + p.earR));
  fox.armL.rotation.set(p.armLx, 0, p.armLz);
  fox.armR.rotation.set(p.armRx, 0, p.armRz);
  fox.legL.rotation.set(p.legLx, 0, 0);
  fox.legR.rotation.set(p.legRx, 0, p.legRz);
  fox.tail.rotation.set(-0.5, 0, -1.0 + p.tail);
  fox.eyes.scale.y = p.eyes;
}
