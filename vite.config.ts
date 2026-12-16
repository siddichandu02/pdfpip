import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { offline } from './build/offline.ts';
import { preloadFonts } from './build/preloadFonts.ts';
import { toolPages } from './build/toolPages.ts';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages serves the site from /pdfpip/
export default defineConfig({
  base: '/pdfpip/',
  plugins: [react(), tailwindcss(), preloadFonts(), offline(), toolPages()],
  // Shown on the about page, next to the link to the changelog.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // The biggest chunk left is the 3D wait-scene helpers (three.js), which only
    // loads on a tool page once files are added. Pages themselves stay small.
    chunkSizeWarningLimit: 600,
  },
});
