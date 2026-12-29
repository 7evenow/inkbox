import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : le jeu marche aussi bien dans un artifact que sur un site.
  base: './',
  // La version d'essai se reconnaît d'un coup d'œil : elle ne doit pas passer pour le jeu.
  plugins:
    mode === 'essai'
      ? [
          {
            name: 'essai',
            transformIndexHtml: () => [
              { tag: 'div', attrs: { style: 'position:fixed;z-index:999;left:50%;top:0;transform:translateX(-50%);padding:2px 12px;border-radius:0 0 8px 8px;background:#ffcf3a;color:#16131d;font:700 12px system-ui,sans-serif;pointer-events:none' }, children: 'VERSION D’ESSAI', injectTo: 'body' as const },
            ],
          },
        ]
      : [],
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
}))
