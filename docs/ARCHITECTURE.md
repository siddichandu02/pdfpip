# How PDFPip is built

PDFPip is a static site: React 18, TypeScript and Vite, served from GitHub Pages. There is no
server code at all. Every file a visitor adds is read, changed and saved inside their own
browser tab, so this document is mostly about how work moves around inside that tab.

If you want to add a tool, read this first, then follow "Add a new tool" in
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Folder map

| Where                                | What lives there                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| `src/tools.ts`                       | The tool registry: id, name, accent colour, shelf, `input` (what files it takes)  |
| `src/routes/`                        | Pages (home, tool page, privacy, FAQ, about, the Pip lab) and the tool loaders    |
| `src/routes/toolLoaders.ts`          | One lazy `import()` per tool screen, so home never downloads every tool           |
| `src/components/<tool>/`             | The screen for one tool, e.g. `merge/MergeTool.tsx`                               |
| `src/components/drop/`               | Shared drop area, file list, undo and the action dock every tool uses             |
| `src/components/result/`             | The done card (download, confetti) and the error card                             |
| `src/components/wait/`               | The story that plays while a tool works: `WaitStage`, `useStory`, one scene each  |
| `src/components/wait/scenes/`        | The flat (SVG + Framer Motion) scenes, the paper helpers and their 3D layer       |
| `src/components/wait/scenes/pilots/` | 3D versions of the scenes: Pip holding and using its tools (three.js)             |
| `src/components/pip/`                | Pip, the folded paper fox, as an SVG with poses and idle moves                    |
| `src/components/pip3d/`              | Pip as a 3D model: the rig, its poses, arm reaching and the props it holds        |
| `src/lib/pdf`, `src/lib/image`       | The real file work (pdf-lib, canvas, exifr ...). Plain functions, unit tested     |
| `src/workers/`                       | One Web Worker per tool, a `*-protocol.ts` with its messages, and `use*Job` hooks |
| `src/offline/`                       | The offline copy (service worker) and the install prompt                          |
| `src/theme/`                         | Light and dark theme, saved per browser                                           |
| `src/i18n/`                          | Languages: the wording per language, `useI18n`, the picker's choice and loading   |
| `e2e/`                               | Playwright tests that push real files through the production build                |
| `build/`                             | Vite plugins: offline copy, font preloads, one page per tool and the sitemap      |
| `public/og/`                         | Link preview pictures, drawn by `npm run og` (`scripts/og-images.mjs`)            |
| `.storybook/`, `src/stories/`        | The component catalog: config, theme toolbar, sample files, intro and foundations |
| `lighthouserc.cjs`                   | Lighthouse CI budgets; `scripts/serve-dist.mjs` serves the build gzipped for it   |

## From drop to download

Merge is the simplest tool to follow; every other tool has the same shape.

```
 DropZone ──files──▶ useFileQueue ──▶ MergeTool ──start(files)──▶ useMergeJob
                                          ▲                          │ postMessage
                                          │                          ▼
                     DoneCard ◀── useStory ◀── progress / done ── merge.worker.ts
                     (download)   (6 s story,                       (lib/pdf/merge.ts)
                                   WaitStage + JarScene)
```

1. **Drop.** `DropZone` checks each file against the tool's drop rules (extensions, size, how
   many; `drop/validate.ts`, built from the tool's `input` in `tools.ts`) and adds it to
   `useFileQueue`. Files can also arrive from the home page's
   big drop area, which hands them over with `drop/handoff.ts`. The home page itself also takes
   files from other apps (`lib/incoming.ts`): a share from Android posts to `./share`, which the
   offline copy (`build/sw.js`) answers by keeping the files in the `shared-files` cache and
   opening `#/?shared`; `PageDrop` then takes them out (once) like a drop. "Open with" on the
   desktop comes through `window.launchQueue`. Both are declared in `manifest.webmanifest`.
2. **Start.** The tool screen calls its job hook, e.g. `useMergeJob`. That hook is a thin wrapper
   round `workers/useWorkerJob.ts` (or `usePreparedJob.ts` for tools with settings). The worker
   is started as soon as there are files (`warm`), so its code is already loaded when the button
   is pressed, and the job still works with the connection off.
3. **Work.** The worker (`workers/merge.worker.ts`) calls the plain functions in `src/lib` and
   posts `progress` messages tagged with a stage (`reading`, `working`, `packing`). The messages
   are typed in `merge-protocol.ts`.
4. **Story.** `wait/useStory.ts` turns the real stages into the story's progress. The story runs
   for at least six seconds (1.5 s with reduced motion) and keeps the last fifth for the finale,
   so a fast job still plays out; it never runs ahead of the real work. A quiet Skip link shows
   after two seconds.
5. **Done.** The result is handed to `result/DoneCard.tsx` as a `Blob`, shown with a file name
   from `lib/pdf/file-names.ts` and saved with an object URL. Nothing is sent anywhere.

If a worker dies without a message, `useWorkerJob` tells two cases apart: the worker file is gone
because a newer version was deployed (it offers a reload), or the browser killed it (usually
memory). Each run gets a fresh worker that is closed afterwards.

### Big files and things that break

- **Heads-up.** `drop/sizeCheck.ts` compares the files with a memory budget for their kind
  (400 MB of PDFs, 300 MB of photos, a third or two thirds of that when `navigator.deviceMemory`
  says 2 or 4 GB) and `SizeHeadsUp` shows the result above the file list in every tool. It never
  blocks anything; the drop rules do that.
- **One file at a time.** Merge reads each file only when its turn comes and lets go of it once
  its pages are copied. The photo batch tools (compress, convert, resize, remove EXIF, image
  watermark) hand the picked `File` to the worker's encoder, which decodes it straight from the
  file (`byteSize` and `readBytes` in `lib/image/compress.ts`), so photos are never all read up
  front.
- **Crashes.** Each tool sits in `PanelBoundary` (`routes/toolPanels.tsx`). Code that could not be
  fetched (`routes/loadError.ts`) gets a retry, or a reload after a new release; a tool that broke
  while in use gets Pip's crash screen with "Start over" and the error behind "What broke", which
  can be copied for a bug report. Every page also sits in `layout/PageBoundary.tsx`, so a crash
  outside a tool keeps the header and footer.

## Wait scenes

Every tool has its own scene in `src/components/wait/scenes/`, e.g. `JarScene` for Merge and
`BreadScene` for Split. A scene is a React component that takes `progress` (0 to 1, where 1 means
"play the finale") plus the user's thumbnails, and draws the story with SVG and Framer Motion.
Scenes are plain functions of progress: they never keep their own timer, which is what keeps the
animation honest about how far the work really is.

The small paper helpers are drawn flat (`Helper.tsx`) and given real 3D bodies by
`With3DHelpers`: the flat helpers stay in the SVG as invisible markers, and a three.js layer
draws a folded-paper helper at each marker's position every frame. So the choreography stays in
SVG, and the 3D layer only follows it.

### 3D scenes

Some scenes also have a 3D cast (`scenes/pilots/`): Pip itself in 3D, holding and using its
tool, and the scene's main props (the merge jar, the loaf and board, the card table, the stamping desk, the paint roller easel, the instant camera and clothesline, the fishing pond and bucket, the office desk with its folder and labels, the writing table with its clipboard form, the easel and notebook of the reading scene, the toy table and block wall of the QR scene, the cork board, darts and fairy lights of the collage scene, the framer's turntable and picture wall of the screenshot scene, the easel, eyedropper and paint cans of the palette scene, the ray gun, pedestal and rack of icons of the favicon scene, the flipbook, easel and film strip of the GIF scene, the printing press, flywheel and drying line of the photo watermark scene). The pieces:

- **`*Plan.ts`** (e.g. `mergePlan.ts`, `breadPlan.ts`): the story as plain numbers and pure
  functions of progress and time. Shared by the flat scene, the 3D layer and the tests, so the
  two drawings always agree on where things are.
- **`*3d.ts`** (e.g. `merge3d.ts`, `bread3d.ts`): builds the three.js objects once and returns an
  `update(progress, t, dt)` that moves them each frame.
- **`Pip3DLayer.tsx`**: the registry of 3D scenes (`PILOTS`) and the transparent canvas laid
  over the flat scene. It lives in its own lazy chunk with three.js.
- **`usePip3D` + `Pip3DSlot`**: a scene asks `usePip3D()` whether to play in 3D, renders
  `<Pip3DSlot kind="..." />` after its SVG, and hides its own flat Pip and props while
  `pip3d.ghost` is true.

The 3D rig is in `src/components/pip3d/`:

- `fox.ts` builds Pip from a few hundred flat-shaded triangles, with joints for the head, ears,
  arms (shoulder and elbow), legs and tail. Each paw has a `grip` group: a prop added there is
  held in that paw.
- `reach.ts` bends an arm so the paw (or a held tool's tip) lands on a point: `reach`,
  `reachWithTip` and `holdAt`.
- `moves.ts` has reusable poses (`cheer`, `proud`, `rest`) and `snapshot` / `mixPose` to blend
  smoothly from one pose to another.
- `tools.ts` builds the props: marker, spoon (with an optional longer handle), quill, knife and
  scissors.
- `sceneStage.ts` sets up the renderer, lights and camera so that one unit at z = 0 is one unit
  of the scene's SVG viewBox (with y flipped). It drops to about 24 frames a second on software
  rendering, and stops drawing when the scene is off screen or the tab is hidden.
- `quality.ts` picks the pixel ratio for every 3D canvas (hero, scene stages, helpers): the
  screen's own density up to 2x, one step down (1.5, 1.25, 1) after each slow second and back up
  after a few smooth ones; always 1x on software rendering.
- `look.ts` holds the shared lights (no tone mapping, a pale lilac sky-light ground) tuned so
  Pip's page-facing folds match the flat drawing's colour, and `crisp()` for picture textures
  (sRGB, mipmaps, anisotropic filtering). The Pip lab shows 2D and 3D Pip side by side to check.

3D only loads when a scene starts, and never without WebGL, with reduced motion, or after the
chunk fails to load: in those cases the flat scene plays exactly as before. The Pip lab
(`#/lab/pip`) plays every 3D scene on its own, without running a tool.

## Languages

All wording lives in `src/i18n/messages/`. `en.ts` is the source and sets the shape; `es.ts` and
`hi.ts` are typed against it, so a missing or extra key fails the type check, and
`i18n.test.ts` also checks that every sentence keeps the same `{slots}`. Components call
`const { t, tn } = useI18n()`: `t('home.allTools')` for a sentence, `t('browser.showing', { shown,
total })` to fill slots, and `tn('browser.count', n)` for one with plural forms (`one` / `other`,
picked by `Intl.PluralRules`). A key a language lacks falls back to English.

English is bundled; the other languages are small chunks loaded with `import()` the first time
they are picked (`load.ts`). `main.tsx` loads a saved choice before the first render, so there is
no English flash. `I18nProvider` sets `<html lang>`, which screen readers use and which turns on
the Devanagari rules in `index.css` (looser leading so vowel marks are not clipped, no negative
tracking). The tool registry (`src/tools.ts`) stays in English; `useLocalTools` swaps in the
translated name and blurb and keeps the English words in `keywords` so search still finds them.

## Testing

- **Unit tests** (Vitest + Testing Library) sit next to the code as `*.test.ts(x)`. File work in
  `src/lib` is tested with files made in the test. Scene plans are tested as plain functions, and
  the 3D casts are tested by running `update` in jsdom and checking where named parts end up
  (for example, that the spoon's bowl stays inside the jar and the arm never stretches past its
  length).
- **End-to-end tests** (Playwright, `e2e/`) build the site, serve it under `/pdfpip/` and run real
  files through every tool on a desktop and a phone profile. They also check that no request
  ever leaves the site, that each page passes axe, and that tools keep working offline.
  `e2e/webgl.ts` can switch WebGL off to test the flat fallbacks.
- **Component catalog** (Storybook, `npm run stories`): each shared component has a
  `*.stories.tsx` next to it, and `Scenes.stories.tsx` plays every wait scene through
  `src/stories/ScenePlayer.tsx`, the real `WaitStage` driven by a loop or a slider. The catalog
  uses the same theme attribute and translations as the app, draws its sample PDFs and photos on
  the spot, and is never part of the deployed site.
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build and e2e on every push
  and pull request. The deploy workflow builds `main` and publishes it to GitHub Pages, keeping
  the hashed files of recent builds so tabs opened before a deploy keep working.
