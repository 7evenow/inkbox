import { defineConfig } from 'vite'

/** L'éditeur de cinématiques : une page à part, qui ne va pas dans le jeu. */
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  assetsInclude: ['**/*.glb'],
  build: { target: 'es2022', outDir: '../../dist-editeur', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
})
