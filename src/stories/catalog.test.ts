import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/*
 * Keeps the component catalog complete: a new UI building block, wait scene
 * or Pip prop without a story fails here.
 */
const src = join(__dirname, '..');
const read = (path: string) => readFileSync(join(src, path), 'utf8');
const files = (dir: string) => readdirSync(join(src, dir));

describe('component catalog', () => {
  it('has a story file for every component in ui/', () => {
    const ui = files('components/ui');
    const components = ui.filter((f) => /^[A-Z]\w+\.tsx$/.test(f) && !f.includes('.stories.'));
    expect(components.length).toBeGreaterThan(5);
    const missing = components.filter((f) => !ui.includes(f.replace('.tsx', '.stories.tsx')));
    expect(missing).toEqual([]);
  });

  it('shows every wait scene', () => {
    const stories = read('components/wait/scenes/Scenes.stories.tsx');
    const scenes = files('components/wait/scenes')
      .filter((f) => /^\w+Scene\.tsx$/.test(f))
      .map((f) => f.replace('.tsx', ''));
    expect(scenes.length).toBeGreaterThan(20);
    const missing = scenes.filter((name) => !new RegExp(`<${name}\\s`).test(stories));
    expect(missing).toEqual([]);
  });

  it('shows every prop Pip can hold', () => {
    const union = read('components/pip/accessories.ts').match(/export type PipAccessory =([^;]+);/);
    const accessories = [...(union?.[1] ?? '').matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect(accessories.length).toBeGreaterThan(20);
    const stories = read('components/pip/Pip.stories.tsx');
    expect(accessories.filter((a) => !stories.includes(`'${a}'`))).toEqual([]);
  });

  it('never points a story at another site', () => {
    const stories = [
      ...files('stories').map((f) => `stories/${f}`),
      ...['ui', 'drop', 'result', 'pip', 'wait', 'wait/scenes'].flatMap((dir) =>
        files(`components/${dir}`)
          .filter((f) => f.endsWith('.stories.tsx'))
          .map((f) => `components/${dir}/${f}`),
      ),
    ].filter((f) => /\.(tsx|ts)$/.test(f) && !f.endsWith('.test.ts'));
    for (const file of stories) {
      // Only the SVG namespace and the app's own live address (a docs link) may appear.
      const urls = read(file).match(/https?:\/\/[^\s'"`)]+/g) ?? [];
      const allowed = ['http://www.w3.org/2000/svg', 'https://siddichandu02.github.io/pdfpip/'];
      expect(urls.filter((u) => !allowed.some((a) => u.startsWith(a)))).toEqual([]);
    }
  });
});
