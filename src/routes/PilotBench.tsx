import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_STEPS } from '../components/wait/progress';
import { BlocksScene } from '../components/wait/scenes/BlocksScene';
import { BoardScene } from '../components/wait/scenes/BoardScene';
import { FrameScene } from '../components/wait/scenes/FrameScene';
import { BreadScene } from '../components/wait/scenes/BreadScene';
import { CardsScene } from '../components/wait/scenes/CardsScene';
import { JarScene } from '../components/wait/scenes/JarScene';
import { LensScene } from '../components/wait/scenes/LensScene';
import { MarkerScene } from '../components/wait/scenes/MarkerScene';
import { PizzaScene } from '../components/wait/scenes/PizzaScene';
import { SuitcaseScene } from '../components/wait/scenes/SuitcaseScene';
import { TailorScene } from '../components/wait/scenes/TailorScene';
import { ShredderScene } from '../components/wait/scenes/ShredderScene';
import { StampScene } from '../components/wait/scenes/StampScene';
import { RollerScene } from '../components/wait/scenes/RollerScene';
import { CameraScene } from '../components/wait/scenes/CameraScene';
import { FishingScene } from '../components/wait/scenes/FishingScene';
import { FlipbookScene } from '../components/wait/scenes/FlipbookScene';
import { FolderScene } from '../components/wait/scenes/FolderScene';
import { PaintScene } from '../components/wait/scenes/PaintScene';
import { PencilScene } from '../components/wait/scenes/PencilScene';
import { QuillScene } from '../components/wait/scenes/QuillScene';
import { PrintScene } from '../components/wait/scenes/PrintScene';
import { RayScene } from '../components/wait/scenes/RayScene';
import { ScrapbookScene } from '../components/wait/scenes/ScrapbookScene';
import { WashScene } from '../components/wait/scenes/WashScene';
import { WaitStage } from '../components/wait/WaitStage';
import { useStillMotion } from '../useStillMotion';

/** How long one run of the pilots takes, like a real job's story. */
const RUN_MS = 8000;

/** Progress from 0 to 1 over RUN_MS, starting again whenever `run` changes. */
function usePlayback(run: number, paused: boolean) {
  const [progress, setProgress] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (paused) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current = Math.min(RUN_MS, elapsed.current + (now - last));
      last = now;
      setProgress(elapsed.current / RUN_MS);
      if (elapsed.current < RUN_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, paused]);
  const restart = () => {
    elapsed.current = 0;
    setProgress(0);
  };
  return { progress, restart };
}

/**
 * The 3D wait scenes (Redact, Merge, Split, ...) playing a whole story on their own,
 * so they can be watched without running a tool. Each stage only mounts near
 * the screen: every 3D scene holds two WebGL contexts (Pip and the helpers)
 * and browsers drop the oldest past about sixteen.
 */
export function PilotBench({
  pages,
  photos = [],
}: {
  pages: readonly string[];
  /** Sample photos for the photo scenes (Images to PDF); drawn pictures stand in when empty. */
  photos?: readonly string[];
}) {
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = useStillMotion();
  const { progress, restart } = usePlayback(run, paused);
  const slice = Math.min(DEFAULT_STEPS.length - 1, Math.floor(progress * DEFAULT_STEPS.length));
  const within = progress * DEFAULT_STEPS.length - slice;
  const step = DEFAULT_STEPS[slice]?.id ?? 'reading';
  const done = progress >= 1;

  return (
    <section aria-labelledby="pilots-heading" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="pilots-heading" className="font-display text-3xl font-bold tracking-tight">
            3D pilots
          </h2>
          <p className="mt-2 max-w-xl text-muted">
            Pip in real 3D, holding its tools. In Redact it draws each black bar with a marker, then
            caps it. In Merge it stirs a tall jar of liquid while the pages sink and dissolve, until
            one document rises out. In Split, wearing a chef's hat, it saws a loaf of pages into
            slices. In Rotate it spins each page like pizza dough by its oven and slides it onto the
            peel on its side. In Sign it dips a quill at its writing desk, signs with a flourish and
            presses a wax seal. In Compress it sits on an overstuffed suitcase, bouncing the lid
            down while it tugs the zip along by its strap. In Images to PDF it pins each photo into
            a scrapbook with a pin from the cushion on its wrist, then claps the book shut and ties
            a bow. In Convert it tosses a photo into a washing machine, holds the door shut while it
            tumbles into new colours, then pegs it on the line. In Resize, in spectacles with a tape
            measure round its neck, it cuts your photo to size with giant shears. In Extract images
            it sits on a crate by a pond and reels each picture out into a bucket. In Edit details
            it peels the old label off a folder, writes the new title on a fresh one and sticks it
            on. In Fill form, in a green eyeshade, it fills in your form with a pencil longer than
            it is tall. In Image to text, in a deerstalker, it reads your photo through a big
            magnifying glass by torchlight and the letters hop into its notebook. In Collage, in a
            sweatband, it throws a dart through each photo to pin it to a cork board, and the string
            of lights along the top wakes up. In Make GIF, in a director's beret, it claps a
            clapperboard and flips each photo of a flipbook over the spiral, then thumbs through it
            so the pictures move.
            {still ? ' Your device asks for less motion, so the flat scenes show instead.' : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            disabled={done}
            className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-50"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPaused(false);
              restart();
              setRun((n) => n + 1);
            }}
            className="rounded-full bg-violet px-4 py-2 text-sm font-semibold text-white shadow-soft transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            Play again
          </button>
        </div>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <OnScreen>
          <WaitStage
            title="Redacting contract.pdf"
            current={step}
            progress={within}
            accent="violet"
            scene={<MarkerScene progress={progress} accent="violet" thumb={pages[0]} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Merging 4 PDFs"
            current={step}
            progress={within}
            accent="violet"
            scene={<JarScene progress={progress} accent="violet" thumbs={pages} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Splitting cookbook.pdf"
            current={step}
            progress={within}
            accent="coral"
            scene={<BreadScene progress={progress} accent="coral" thumb={pages[0]} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Rotating menu.pdf"
            current={step}
            progress={within}
            accent="sunshine"
            scene={
              <PizzaScene progress={progress} accent="sunshine" thumb={pages[1] ?? pages[0]} />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Signing offer.pdf"
            current={step}
            progress={within}
            accent="sky"
            scene={<QuillScene progress={progress} accent="sky" thumb={pages[2] ?? pages[0]} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Packing holiday.pdf"
            current={step}
            progress={within}
            accent="coral"
            scene={
              <SuitcaseScene progress={progress} accent="coral" thumb={pages[3] ?? pages[0]} />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Making a scrapbook of 5 photos"
            current={step}
            progress={within}
            accent="mint"
            scene={<ScrapbookScene progress={progress} accent="mint" photos={photos} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Converting garden.png to WEBP"
            current={step}
            progress={within}
            accent="sky"
            scene={
              <WashScene
                progress={progress}
                accent="sky"
                thumb={photos[1] ?? photos[0]}
                label="WEBP"
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Trimming holiday.jpg to 1920 � 1080"
            current={step}
            progress={within}
            accent="sunshine"
            scene={
              <TailorScene
                progress={progress}
                accent="sunshine"
                thumb={photos[2] ?? photos[0]}
                aspect={16 / 9}
                label="1920 � 1080"
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Cleaning the location out of picnic.jpg"
            current={step}
            progress={within}
            accent="mint"
            scene={
              <ShredderScene progress={progress} accent="mint" thumb={photos[1] ?? photos[0]} />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Putting the pages of notes.pdf in order"
            current={step}
            progress={within}
            accent="sky"
            scene={<CardsScene progress={progress} accent="sky" thumbs={pages} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Stamping numbers onto thesis.pdf"
            current={step}
            progress={within}
            accent="coral"
            scene={
              <StampScene
                progress={progress}
                accent="coral"
                thumb={pages[2] ?? pages[0]}
                pages={5}
                labels={['1 of 5', '2 of 5', '3 of 5', '4 of 5', '5 of 5']}
                position="bottom-right"
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Rolling a watermark onto contract.pdf"
            current={step}
            progress={within}
            accent="violet"
            scene={
              <RollerScene
                progress={progress}
                accent="violet"
                thumb={pages[1] ?? pages[0]}
                pages={4}
                mark={{ text: 'CONFIDENTIAL', color: 'rgb(214 41 56)', angle: 35 }}
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Snapping the pages of slides.pdf into pictures"
            current={step}
            progress={within}
            accent="sky"
            scene={
              <CameraScene
                progress={progress}
                accent="sky"
                thumb={pages[2] ?? pages[0]}
                pages={[1, 2, 3, 4, 5, 6]}
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Reeling the pictures out of brochure.pdf"
            current={step}
            progress={within}
            accent="mint"
            scene={
              <FishingScene
                progress={progress}
                accent="mint"
                thumb={pages[3] ?? pages[0]}
                pictures={photos}
                count={4}
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Writing a new label for minutes.pdf"
            current={step}
            progress={within}
            accent="sunshine"
            scene={
              <FolderScene
                progress={progress}
                accent="sunshine"
                thumb={pages[1] ?? pages[0]}
                title="Board minutes"
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Filling in the answers on signup.pdf"
            current={step}
            progress={within}
            accent="coral"
            scene={
              <PencilScene
                progress={progress}
                accent="coral"
                thumb={pages[2] ?? pages[0]}
                flatten
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Reading the words off note.jpg"
            current={step}
            progress={within}
            accent="sky"
            scene={<LensScene progress={progress} accent="sky" thumb={photos[1] ?? photos[0]} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Stacking a QR code for the cafe menu"
            current={step}
            progress={within}
            accent="mint"
            scene={<BlocksScene progress={progress} accent="mint" />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Pinning up a mood board of 6 photos"
            current={step}
            progress={within}
            accent="sky"
            scene={<BoardScene progress={progress} accent="sky" photos={photos} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Framing a screenshot of the sales dashboard"
            current={step}
            progress={within}
            accent="violet"
            scene={
              <FrameScene progress={progress} accent="violet" photo={photos[2] ?? photos[0]} />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Drawing a palette out of the beach photo"
            current={step}
            progress={within}
            accent="sunshine"
            scene={
              <PaintScene
                progress={progress}
                accent="sunshine"
                photo={photos[1] ?? photos[0]}
                colors={['#2a6f97', '#61a5c2', '#f2cc8f', '#e07a5f', '#3d405b']}
              />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Zapping the shop logo down to a favicon"
            current={step}
            progress={within}
            accent="sky"
            scene={<RayScene progress={progress} accent="sky" photo={photos[0]} />}
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Flipping holiday snaps into a GIF"
            current={step}
            progress={within}
            accent="sunshine"
            scene={
              <FlipbookScene progress={progress} accent="sunshine" photos={photos} pages={6} />
            }
          />
        </OnScreen>
        <OnScreen>
          <WaitStage
            title="Printing a logo onto 4 beach photos"
            current={step}
            progress={within}
            accent="sunshine"
            scene={<PrintScene progress={progress} accent="sunshine" photos={photos} tiled />}
          />
        </OnScreen>
      </div>
    </section>
  );
}

/**
 * Mounts its children only while they are near the screen. The lab shows
 * every scene, and each 3D layer needs its own WebGL context; browsers only
 * keep a handful, so far-away scenes give theirs back.
 */
export function OnScreen({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Starts empty and mounts once seen; the test DOM never reports anything, so it shows everything there.
  const [near, setNear] = useState(
    () => typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent),
  );
  // Until a stage has been seen, hold about one stage's room, or every empty box would count as on screen.
  const [height, setHeight] = useState(480);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (!entry.isIntersecting) setHeight(el.offsetHeight);
        setNear(entry.isIntersecting);
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={className} style={near ? undefined : { minHeight: height }}>
      {near ? children : null}
    </div>
  );
}
