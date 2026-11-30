import { lazy, Suspense, type Dispatch, type RefObject } from 'react';
import { Pip } from '../pip/Pip';
import { Pettable } from '../pip/Pettable';
import type { PipAccessory } from '../pip/accessories';
import { Fallback } from '../wait/scenes/Fallback';
import { moodOf, type HeroPipEvent, type HeroPipState } from './heroPip';
import { loadHeroPip3D, type Pip3DMode, type useLate3D } from './heroPipHooks';

const HeroPip3D = lazy(loadHeroPip3D);

/**
 * Pip's corner of the drop card. The flat Pip shows at once and keeps the
 * box's size; once the 3D Pip is drawing (see useLate3D and HeroPipLayer) the
 * flat one fades out and the corner stays a tap target for reactions.
 */
export function HeroPipStage({
  stage,
  mode,
  state,
  dispatch,
  accessory,
  asleep,
  className = '',
}: {
  stage: RefObject<HTMLDivElement>;
  mode: Pip3DMode;
  state: HeroPipState;
  dispatch: Dispatch<HeroPipEvent>;
  accessory: PipAccessory | null;
  asleep: boolean;
  className?: string;
}) {
  const mood = moodOf(state);
  const flatPose =
    mood === 'drag' || mood === 'react'
      ? 'celebrate'
      : mood === 'caught'
        ? 'hold'
        : asleep
          ? 'sit'
          : 'wave';

  return (
    <div
      ref={stage}
      aria-hidden="true"
      data-testid="pip-stage"
      data-mood={mood}
      data-scene={state.scene}
      data-pip={mode === 'ready' ? '3d' : 'flat'}
      onClick={() => dispatch({ type: 'click', roll: Math.random() })}
      className={`relative flex cursor-pointer items-end justify-center select-none ${className}`}
    >
      <div
        className={`h-[68%] max-h-36 pb-[12%] transition-opacity duration-300 ${
          mode === 'ready' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {mode === 'ready' ? null : (
          <Pettable className="h-full">
            {({ flipping }) => (
              <Pip
                pose={flipping ? 'celebrate' : flatPose}
                watch
                asleep={asleep && !flipping && mood === 'idle'}
                accessory={mood === 'idle' || mood === 'hover' ? accessory : null}
                className="h-full"
              />
            )}
          </Pettable>
        )}
      </div>
    </div>
  );
}

/** The card-wide 3D canvas. Put it straight inside the card, before the content. */
export function HeroPipLayer({
  stage,
  state,
  still,
  picture,
  late,
}: {
  stage: RefObject<HTMLDivElement>;
  state: HeroPipState;
  still: boolean;
  picture: string | null;
  late: ReturnType<typeof useLate3D>;
}) {
  if (!late.on) return null;
  return (
    <Fallback onError={late.fail}>
      <Suspense fallback={null}>
        <HeroPip3D
          stage={stage}
          mood={moodOf(state)}
          scene={state.scene}
          take={state.take}
          reaction={state.reaction}
          still={still}
          picture={picture}
          onReady={late.ready}
          onFail={late.fail}
        />
      </Suspense>
    </Fallback>
  );
}
