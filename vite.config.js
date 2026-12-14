import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',                       // relative paths so dist/ works from any folder
  build: {
    chunkSizeWarningLimit: 1000,
    // Two pages: the game, and the standalone .glb Character Studio (glb-character-creator skill).
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), creator: resolve(__dirname, 'creator.html') } },
  },
});
