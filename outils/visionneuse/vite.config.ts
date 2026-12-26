import { defineConfig } from 'vite'

/** La visionneuse des persos : une page à part, qui ne va pas dans le jeu. */
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  assetsInclude: ['**/*.glb'],
  build: { target: 'es2022', outDir: '../../dist-persos', emptyOutDir: true, chunkSizeWarningLimit: 2900 },
})
