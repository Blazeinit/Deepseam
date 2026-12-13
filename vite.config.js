import { defineConfig } from 'vite';

export default defineConfig({
  base: './',                       // relative paths so dist/ works from any folder
  build: { chunkSizeWarningLimit: 1000 },
});
