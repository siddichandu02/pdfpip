/*
 * A still 3D Pip for the Pip lab's 2D vs 3D comparison (its own lazy chunk,
 * with three.js). Same model, lights and density rules as the live scenes,
 * drawn once and again whenever the accent, the theme or the size changes.
 */
import { useEffect, useRef } from 'react';
import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Accent } from '../ui';
import { FOX_HEIGHT, buildFox, type Track } from './fox';
import { isSoftware } from './gpu';
import { applyPaperLook } from './look';
import { startDpr } from './quality';

export interface PipStill3DProps {
  accent: Accent;
  /** Device pixels per CSS pixel; leave out to follow the screen (up to 2). */
  dpr?: number;
  /** How far Pip is turned toward the viewer's left, in radians. */
  turn?: number;
  onReady?: () => void;
  onFail?: () => void;
}

const cssColor = (name: string) =>
  new Color(
    getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || '#ff6b8b',
  );

/**
 * One 3D Pip standing in a transparent canvas that fills its parent.
 *
 * @example
 * <div className="h-64"><PipStill3D accent="coral" /></div>
 */
export default function PipStill3D({ accent, dpr, turn = 0.5, onReady, onFail }: PipStill3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onReady, onFail });
  useEffect(() => {
    callbacks.current = { onReady, onFail };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      callbacks.current.onFail?.();
      return;
    }
    renderer.setPixelRatio(dpr ?? startDpr(window.devicePixelRatio, isSoftware(renderer)));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
    el.appendChild(canvas);

    const disposables: { dispose: () => void }[] = [];
    const track: Track = (thing) => {
      disposables.push(thing);
      return thing;
    };
    const scene = new Scene();
    const { sun, rim } = applyPaperLook(renderer, scene, cssColor('sky'));
    // Pip stands with its head near the top; leave a little room all round.
    const frame = FOX_HEIGHT * 1.25;
    const dist = frame / 2 / Math.tan((11 * Math.PI) / 180);
    const camera = new PerspectiveCamera(22, 1, 1, dist * 3);
    camera.position.set(0, FOX_HEIGHT / 2, dist);
    camera.lookAt(0, FOX_HEIGHT / 2, 0);
    sun.position.set(-60, 90, dist);
    rim.position.set(80, 40, -120);

    let fox: ReturnType<typeof buildFox> | null = null;
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      if (fox) scene.remove(fox.root);
      fox = buildFox(cssColor(accent), track);
      fox.root.rotation.y = turn;
      scene.add(fox.root);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      el.dataset.drawn = 'true';
      callbacks.current.onReady?.();
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    // The theme toggle swaps the CSS colours; draw again in the new ones.
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      ro.disconnect();
      mo.disconnect();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [accent, dpr, turn]);

  return <div ref={host} aria-hidden="true" data-testid="pip-still-3d" className="h-full w-full" />;
}
