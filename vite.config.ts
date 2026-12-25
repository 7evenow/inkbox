import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Chemins relatifs : le jeu marche aussi bien dans un artifact que sur un site.
  base: './',
  assetsInclude: ['**/*.glb'],
  build: {
    target: 'es2022',
    // three.js et le perso dépassent chacun le seuil d'alerte par défaut.
    chunkSizeWarningLimit: 2900,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
