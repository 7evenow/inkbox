import { defineConfig } from 'vite'

/** L'éditeur d'animations : une page à part, qui ne va pas dans le jeu. */
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  assetsInclude: ['**/*.glb'],
  build: { target: 'es2022', outDir: '../../dist-animations', emptyOutDir: true, chunkSizeWarningLimit: 4500 },
})
