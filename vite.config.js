import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { resolve, relative, sep } from 'node:path';
import { realpathSync } from 'node:fs';

/**
 * Blender live link (docs/BLENDER.md), dev server only: watch public/levels/ and tell the page
 * which file changed (custom HMR event 'deepseam:levels'); src/blender/levelLoader.js hot-swaps
 * that level in place. Writes are debounced, so a file Blender is still writing isn't read early.
 */
function deepseamLevels() {
  const dir = resolve(__dirname, 'public/levels');
  return {
    name: 'deepseam-levels',
    apply: 'serve',
    configureServer(server) {
      server.watcher.add(dir);
      const timers = new Map();
      const changed = (path) => {
        if (!path.startsWith(dir + sep) || !/\.(glb|json)$/i.test(path) || /[\\/]\./.test(path.slice(dir.length))) return; // .tmp files: skip
        clearTimeout(timers.get(path));
        timers.set(path, setTimeout(() => {
          timers.delete(path);
          const file = relative(dir, path).split(sep).join('/');
          server.ws.send({ type: 'custom', event: 'deepseam:levels', data: { file, t: Date.now() } });
        }, 250));
      };
      server.watcher.on('add', changed);
      server.watcher.on('change', changed);
      server.watcher.on('unlink', changed);
    },
  };
}

function realNodeModules() {
  try { return realpathSync(resolve(__dirname, 'node_modules')); } catch { return resolve(__dirname, 'node_modules'); }
}

export default defineConfig({
  base: './',                       // relative paths so dist/ works from any folder
  plugins: [deepseamLevels()],
  // A git worktree may symlink node_modules from the main checkout: let the dev server read it.
  server: { fs: { allow: [searchForWorkspaceRoot(process.cwd()), realNodeModules()] } },
  // Pre-bundle the three.js addons the Blender link imports lazily, so the first export or level
  // load doesn't make the dev server re-optimise and reload the page mid-game.
  optimizeDeps: {
    include: [
      'three/addons/loaders/GLTFLoader.js', 'three/addons/loaders/DRACOLoader.js',
      'three/addons/exporters/GLTFExporter.js', 'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  build: {
    chunkSizeWarningLimit: 1000,
    // Two pages: the game, and the standalone .glb Character Studio (glb-character-creator skill).
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), creator: resolve(__dirname, 'creator.html') } },
  },
});
