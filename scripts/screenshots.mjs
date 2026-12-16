// Runs the screenshot checks (visual/) inside the official Playwright Linux
// image, the same one CI uses, so the pictures match pixel for pixel.
//
//   npm run test:visual              compare with the stored pictures
//   npm run test:visual -- --update-snapshots=all   store new ones
//
// Needs Docker. node_modules for Linux lives in its own Docker volume, so the
// one on your machine is left alone.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(
  readFileSync(new URL('../node_modules/@playwright/test/package.json', import.meta.url), 'utf8'),
);
const image = `mcr.microsoft.com/playwright:v${version}-noble`;
const args = process.argv.slice(2).map((a) => `'${a.replace(/'/g, `'\\''`)}'`);

const docker = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    '--ipc=host',
    '-e',
    'CI=1',
    '-v',
    `${root}:/work`,
    '-v',
    'pdfpip-visual-modules:/work/node_modules',
    '-w',
    '/work',
    image,
    'bash',
    '-c',
    `npm ci --no-audit --no-fund && npx playwright test -c playwright.visual.config.ts ${args.join(' ')}`,
  ],
  { stdio: 'inherit' },
);
process.exit(docker.status ?? 1);
