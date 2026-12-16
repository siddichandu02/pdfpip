import { useEffect, useState, type ReactNode } from 'react';
import type { Accent } from '../components/ui';
import { DEFAULT_STEPS, stepAt } from '../components/wait/progress';
import { WaitStage } from '../components/wait/WaitStage';

/** One run of a story, like a real job's minimum, then a short rest before it starts over. */
const RUN_MS = 8000;
const REST_MS = 1600;

/** Progress from 0 to 1 over RUN_MS, looping, while `on` is true. */
function useLoop(on: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) % (RUN_MS + REST_MS);
      setValue(Math.min(1, t / RUN_MS));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return value;
}

export interface ScenePlayerProps {
  /** What the wait screen says the tool is doing. */
  title: string;
  accent: Accent;
  /** Plays the whole story on a loop. Off: `progress` holds the scene still. */
  play: boolean;
  /** Where in the story to hold, 0 to 1, when not playing. */
  progress: number;
  scene: (progress: number) => ReactNode;
}

/** A tool's wait screen with its story scene, driven by a loop or a slider instead of a real job. */
export function ScenePlayer({ title, accent, play, progress, scene }: ScenePlayerProps) {
  const looped = useLoop(play);
  const value = play ? looped : progress;
  const { current, progress: within } = stepAt(DEFAULT_STEPS, value);
  return (
    <WaitStage
      title={title}
      accent={accent}
      current={current}
      progress={within}
      scene={scene(value)}
    />
  );
}
