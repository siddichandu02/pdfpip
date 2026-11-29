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

## How the code is laid out

| Where                          | What lives there                                                               |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `src/tools.ts`                 | The list of tools: name, accent colour, blurb, what files each one takes       |
| `src/routes/`                  | Pages (home, tool page, privacy, FAQ, about) and the lazy loader for each tool |
| `src/components/<tool>/`       | The screen for one tool, e.g. `merge/MergeTool.tsx`                            |
| `src/lib/pdf`, `src/lib/image` | The actual file work (pdf-lib, canvas, exifr). Plain functions, unit tested    |
| `src/workers/`                 | One Web Worker per tool plus a small `*-protocol.ts` with its messages         |
| `src/components/wait/`         | The story animations that play while a tool works, one scene per tool          |
| `src/components/drop/`         | The drop area, file list, undo and the main action button shared by tools      |
| `e2e/`                         | Playwright tests that run real files through the production build              |

A tool is usually four pieces: the work in `src/lib`, a worker that runs it off the main thread,
a screen in `src/components/<tool>` and an entry in `src/tools.ts` and `src/routes/toolLoaders.ts`.
Merge is the simplest one to read first.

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
```

`npm run format` fixes formatting. If a change alters how the home page or a README screenshot
looks, `npm run build && npm run media` retakes the pictures in `docs/media`.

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

## License

By contributing you agree that your work is released under the [MIT license](LICENSE).
