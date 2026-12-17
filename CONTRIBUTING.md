# Contributing to PDFPip

Thanks for wanting to help. Bug reports, ideas and pull requests are all welcome, small ones
included: a typo, a clearer sentence or a test for an edge case is a real contribution.

## The one rule

**Files never leave the device.** Every tool has to work fully in the browser. That means:

- no uploads, no server side processing and no "send it to an API for the hard part";
- no analytics, trackers, error reporting services or third-party requests at runtime;
- fonts, workers and libraries are bundled with the site, never loaded from a CDN.

The privacy page reads the browser's own request log, and the e2e tests check that nothing goes
to another site, so a change that breaks this will show up quickly. If a feature cannot be built
without a server, it does not belong in PDFPip.

## Before you start

- **Found a bug?** [Open a bug report](https://github.com/siddichandu02/pdfpip/issues/new?template=bug_report.yml).
  Please don't attach a private document. A description of the file (pages, size, where it came
  from) or a made-up file that shows the same problem is enough.
- **Want a new tool or a bigger change?** [Open an idea](https://github.com/siddichandu02/pdfpip/issues/new?template=feature_request.yml)
  first, so we can agree on the shape before you spend time on it.
- **Small fix?** Go ahead and open a pull request.

## Getting set up

You need Node 22 or newer.

```bash
git clone https://github.com/siddichandu02/pdfpip.git
cd pdfpip
npm install
npx playwright install chromium   # once, for the e2e tests
npm run dev
```

The dev server prints a local address. The site is served under `/pdfpip/`, the same path as on
GitHub Pages.

To look at a component on its own, `npm run stories` starts the component catalog (Storybook) at
http://localhost:6006: every UI building block, the result cards, Pip and every tool's wait scene
playing on a loop, in both themes and all three languages.

## How the code is laid out

| Where                           | What lives there                                                               |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `src/tools.ts`                  | The list of tools: name, accent colour, blurb, what files each one takes       |
| `src/routes/`                   | Pages (home, tool page, privacy, FAQ, about) and the lazy loader for each tool |
| `src/components/<tool>/`        | The screen for one tool, e.g. `merge/MergeTool.tsx`                            |
| `src/lib/pdf`, `src/lib/image`  | The actual file work (pdf-lib, canvas, exifr). Plain functions, unit tested    |
| `src/workers/`                  | One Web Worker per tool plus a small `*-protocol.ts` with its messages         |
| `src/components/wait/`          | The story animations that play while a tool works, one scene per tool          |
| `src/components/drop/`          | The drop area, file list, undo and the main action button shared by tools      |
| `src/components/pip/`, `pip3d/` | Pip, flat (SVG) and in 3D (three.js, loaded only when needed)                  |
| `src/i18n/messages/`            | Every interface text in English, Spanish and Hindi                             |
| `build/`                        | Vite plugins (offline copy, tool pages, font preload) and checks on the build  |
| `scripts/`                      | One-off helpers: README pictures, link preview images, screenshot runner       |
| `e2e/`, `visual/`               | Playwright tests on the production build, and the stored screenshot tests      |

A tool is usually four pieces: the work in `src/lib`, a worker that runs it off the main thread,
a screen in `src/components/<tool>` and an entry in `src/tools.ts` and `src/routes/toolLoaders.ts`.
Merge is the simplest one to read first. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how
those pieces talk to each other.

## Add a new tool

This walks through a small made-up tool, **Reverse PDF** (flip the page order), from start to
finish. Copy the shape; Merge is the real tool it is modelled on.

**1. The work, as a plain function** in `src/lib/pdf/reverse.ts`. No React, no worker, so it is
easy to test. Report progress in named stages so the wait story can follow along.

```ts
import { PDFDocument } from 'pdf-lib';

export type ReverseStage = 'reading' | 'working' | 'packing';

/** Returns a copy of the PDF with its pages in reverse order. */
export async function reversePdf(
  bytes: ArrayBuffer,
  onProgress: (p: { stage: ReverseStage; progress: number }) => void,
) {
  onProgress({ stage: 'reading', progress: 0 });
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const order = src.getPageIndices().reverse();
  onProgress({ stage: 'working', progress: 0.5 });
  for (const page of await out.copyPages(src, order)) out.addPage(page);
  onProgress({ stage: 'packing', progress: 0.9 });
  return out.save();
}
```

Add `reverse.test.ts` next to it: build a small PDF in the test, reverse it and check the order.

**2. The worker and its messages.** `src/workers/reverse-protocol.ts` types what goes in and out:

```ts
import type { ReverseStage } from '../lib/pdf/reverse';

export interface ReverseRequest {
  file: File;
}

export type ReverseReply =
  | { type: 'progress'; stage: ReverseStage; progress: number }
  | { type: 'done'; bytes: Uint8Array }
  | { type: 'error'; message: string };
```

`src/workers/reverse.worker.ts` runs the function and posts the replies. Transfer the result's
buffer instead of copying it:

```ts
/// <reference lib="webworker" />
import { reversePdf } from '../lib/pdf/reverse';
import { unexpectedMessage } from './fail';
import type { ReverseReply, ReverseRequest } from './reverse-protocol';

const post = (msg: ReverseReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<ReverseRequest>) => {
  try {
    const bytes = await reversePdf(await event.data.file.arrayBuffer(), (p) =>
      post({ type: 'progress', ...p }),
    );
    post({ type: 'done', bytes }, [bytes.buffer]);
  } catch (err) {
    post({ type: 'error', message: unexpectedMessage(err, 'Something went wrong. Try again.') });
  }
};
```

**3. A job hook** in `src/workers/useReverseJob.ts`, on top of `useWorkerJob` (or
`usePreparedJob` if the tool has settings). It owns the worker's life: one fresh worker per run,
started early once files are added (`warm`), and the "a newer version is out" check.

```ts
import { useCallback } from 'react';
import type { ReverseRequest } from './reverse-protocol';
import { useWorkerJob, type WorkerFactory } from './useWorkerJob';

const reverseWorker: WorkerFactory = () =>
  new Worker(new URL('./reverse.worker.ts', import.meta.url), { type: 'module', name: 'reverse' });

const finish = ({ bytes }: { bytes: Uint8Array }) => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
});

/** Reverse a PDF's pages in a Web Worker. */
export function useReverseJob(createWorker = reverseWorker, warm = false) {
  const { job, clock, start, reset } = useWorkerJob<
    ReverseRequest,
    'reading' | 'working' | 'packing',
    { bytes: Uint8Array },
    { blob: Blob }
  >({ createWorker, warm, firstStage: 'reading', finish, crashMessage: 'Something went wrong.' });
  const run = useCallback((file: File) => start({ file }), [start]);
  return { job, clock, start: run, reset };
}
```

**4. The screen** in `src/components/reverse/ReverseTool.tsx`. Start from
`merge/MergeTool.tsx`: `useFileQueue(tool.id)` for the files, `ToolWorkbench` for the drop area and
file list, your job hook, `useStory` to stretch the run into the wait story, then `WaitStage`,
`DoneCard` and `ErrorCard` for the three states.

**5. Register it.** These are the only lists a tool has to join:

| File                                | What to add                                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/tools.ts`                      | An entry: id, name, category, shelf, `added` date, accent, blurb, `input`, keywords, `ready: true` |
| `src/i18n/messages/*.ts`            | `tools.<id>.name` and `.blurb` in every language (English must match `src/tools.ts`)               |
| `src/routes/toolLoaders.ts`         | `reverse: () => import('../components/reverse/ReverseTool').then((m) => m.ReverseTool)`            |
| `src/components/tools/ToolIcon.tsx` | A 24 x 24 line icon under the tool's id (a plain page shows until then)                            |
| `src/components/home/suggest.ts`    | The id in the lists for the file kinds it opens, so a home drop suggests it                        |
| `src/components/pip/accessories.ts` | What Pip holds when the tool's card is hovered (optional)                                          |

The tool page, its title, the home grid, search and the command palette all read `TOOLS`, so
nothing else needs touching. The build also gives every ready tool its own page at
`tools/<id>/` (title, description and link preview for search engines and shared links) and
lists it in `sitemap.xml`; run `npm run og` once to draw its link preview picture into
`public/og/` (a test fails until it exists).

**6. A wait scene.** Every tool gets its own Pip story in `src/components/wait/scenes/`, driven
only by `progress` (0 to 1, where 1 plays the finale). Give every paper helper a job, add a
`data-part="helper-job"` marker and list the scene in `helperJobs.test.tsx`, which checks none of
them stand idle, and add
the scene to the Pip lab (`src/routes/PipLab.tsx`). For a 3D version, add a `*Plan.ts` and a
`*3d.ts` in `scenes/pilots/` and register it in `PILOTS` in `Pip3DLayer.tsx`; see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#3d-scenes).

**7. Tests.** A unit test for the screen (`ReverseTool.test.tsx`, with a fake worker), an e2e spec
that runs a real file through the build (`e2e/reverse.spec.ts`, using `e2e/make-pdf.ts`), and
bump the counts in `src/tools.test.ts` and `e2e/tool-grid.spec.ts`. Add the id to the lists in
`e2e/a11y.spec.ts` (axe on the page with a file added) and `e2e/recovery.spec.ts` (the worker
fails or the app was updated mid-run).

Then store its four screenshots with
`npm run test:visual -- --update-snapshots=missing` (or the "Update screenshots" workflow);
`build/screenshots.test.ts` fails until they are there.

## What a change needs

- **Tests.** New logic in `src/lib` gets unit tests next to it (`*.test.ts`). A new tool or a
  change to a flow gets an e2e test in `e2e/`. Tests make their own files (see `e2e/make-pdf.ts`)
  instead of checking in binary fixtures.
- **Accessibility.** Everything works with a keyboard, has a visible focus ring and a proper
  label. `e2e/a11y.spec.ts` runs axe on every page and tool; add new screens to it.
- **Reduced motion.** Animations use Framer Motion and fall back to a simple fade when
  `prefers-reduced-motion` is on. The `useStillMotion` hook tells you which to use.
- **Small screens.** Check your change at 360px wide as well as on a laptop.
- **Light and dark.** Use the colour tokens (`bg-surface`, `text-muted`, the accent names) rather
  than fixed colours so both themes keep working.
- **A story.** A new shared component gets a `Name.stories.tsx` next to it, and a new wait scene
  goes in `src/components/wait/scenes/Scenes.stories.tsx`. `src/stories/catalog.test.ts` checks
  that none are missing.
- **Plain words.** Interface text is short and friendly and avoids jargon. We say "your device",
  not "client side".

## Checks

These must pass before a pull request is merged. CI runs the same ones.

```bash
npm run lint        # ESLint + Prettier
npm run typecheck
npm run test        # Vitest
npm run build
npm run test:e2e    # Playwright, builds and serves the site first
npm run stories:build  # the component catalog still builds
npm run test:visual    # screenshots of every page (needs Docker, see below)
npm run lighthouse     # speed, accessibility and size budgets (after a build, see below)
```

`npm run format` fixes formatting.

### README pictures

The screenshots and GIFs in `docs/media` come from `npm run media`, which drives the production
build with Playwright (run `npm run build` first). If a change alters how the home page, Split PDF
or the Merge and Redact stories look, retake them; pass names to retake only some:

```bash
npm run media -- home phone          # the home page screenshots
npm run media -- merge-gif redact-gif
```

On Windows the script asks Chromium to use the real graphics card, so the 3D scenes record at full
quality; elsewhere it falls back to software drawing, which looks softer. Look at the GIFs before
you commit them. `build/readme.test.ts` checks that every picture the README shows exists, has a
description, and that each GIF stays under 5 MB.

### Screenshot tests

`visual/tool-pages.visual.ts` takes a picture of home and of every tool page, in light and dark,
at 360px and 1280px, and compares it with the stored one in `visual/__screenshots__`. Pip is drawn
flat, motion is reduced and the drifting background is left out, so the pictures only change
when the page really does.

Fonts and colours come out slightly differently on each operating system, so the pictures are
made and checked inside the official Playwright Linux image, the same one CI uses:

```bash
npm run test:visual                                 # compare (needs Docker)
npm run test:visual -- --update-snapshots=changed   # store new pictures after a visual change
npm run test:visual -- -g merge                     # only the Merge PDF pictures
```

No Docker? Run the "Update screenshots" workflow from the Actions tab on your branch, download
its `screenshots` file and unpack it into `visual/__screenshots__`. When the CI job fails, the
`screenshot-diffs` download shows the expected picture, the actual one and the difference.
Look at every changed picture before you commit it.

`npm run test:visual:local` runs the same checks on your own machine without Docker. It is handy
while you work, but its pictures won't match the stored ones; don't commit them.

### Lighthouse budgets

`npm run lighthouse` runs [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) on the
production build (run `npm run build` first). `scripts/serve-dist.mjs` serves `dist/` under
`/pdfpip/` with gzip, like GitHub Pages, and each page in `lighthouserc.cjs` is checked three
times on a phone profile. The middle run must meet every budget:

- accessibility, best practices and SEO at 100; performance at 80 or more on tool pages and 50
  or more on home
- first paint under 3 s, largest paint under 4.5 s, layout shift under 0.05
- JavaScript, CSS, fonts and the whole page under fixed sizes (gzipped)
- not one request to another site

Home scores lower because Lighthouse draws without a GPU, and the soft card shadows and the 3D
Pip are slow to draw in software; phones with a GPU don't pay that. The size and timing budgets are what catch
a real slowdown. If a budget fails, open the report in the `lighthouse` download of the CI run
(or `.lighthouseci/` locally) to see what grew. Raise a budget only when the extra weight is worth
it, and say why in the pull request. Chrome must be installed locally; set `CHROME_PATH` if
Lighthouse can't find it.

## Pull requests

- Keep each pull request about one thing. Several small ones are easier to review than one big one.
- Write commit messages as short plain sentences: `fix dropzone flicker on drag leave`.
- Say what you changed and how you checked it. A screenshot helps for anything visual.
- New npm packages need a good reason. Prefer well-known, maintained ones, and remember they
  ship to every visitor.

## Pip

Pip, the folded paper fox, is PDFPip's own character. If you add a tool, it deserves a scene of
its own: Pip acts the job out instead of showing a spinner. Have a look at the scenes in
`src/components/wait/scenes` and the Pip lab at `#/lab/pip` in the dev server before you start.

Every scene is built twice. The flat SVG version always works and is what plays with reduced
motion or without WebGL; the 3D version draws on top of it and follows its timing. Pip should
really hold and use the tool, the helpers should always have a job, and the 3D version should
never have fewer details than the flat one. The "3D scenes" part of
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) shows how they fit together.

## License

By contributing you agree that your work is released under the [MIT license](LICENSE).
