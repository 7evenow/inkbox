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
    // Un robot joue parfois des minutes entières : sur une machine occupée, 5 s ne lui suffisent pas.
    testTimeout: 30_000,
  },
})
