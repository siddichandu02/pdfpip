import type { StorybookConfig } from '@storybook/react-vite';

// Plugins from vite.config.ts that only make sense for the real site
// (offline copy, one page per tool, font preload tags).
const SITE_ONLY = new Set(['offline-copy', 'tool-pages', 'preload-fonts']);

/**
 * Component catalog: `npm run stories` to browse it, `npm run stories:build`
 * for a static copy in storybook-static/. Never part of the deployed site.
 */
const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  viteFinal(config) {
    config.base = './';
    config.plugins = (config.plugins ?? []).flat().filter((plugin) => {
      const name = plugin && typeof plugin === 'object' && 'name' in plugin ? plugin.name : '';
      return !SITE_ONLY.has(name);
    });
    return config;
  },
};

export default config;
