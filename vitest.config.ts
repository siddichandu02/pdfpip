import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
      css: false,
      // Tool tests render whole pages in jsdom. On a busy machine with every
      // worker going, a few of them need more than the default 5 s.
      testTimeout: 15_000,
      coverage: { provider: 'v8', reporter: ['text', 'html'], include: ['src/**'] },
    },
  }),
);
