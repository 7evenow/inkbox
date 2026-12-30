// La page « La scène du toit avec les looks » : le jeu tel quel, plus `toit.ts` par-dessus.
// Rien n'est changé dans src/ : la seule retouche se fait ici, à la construction.
//   npx vite build -c outils/toit/vite.config.ts --outDir <dossier>/toit
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const racine = fileURLToPath(new URL('../..', import.meta.url))
/** Le jeu ne montre sa partie qu'en développement : la page en a besoin aussi. */
const RESERVE = 'if (import.meta.env.DEV) Object.assign(window, { inkbox:'

export default defineConfig({
  root: racine,
  base: './',
  plugins: [
    {
      name: 'toit',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/principal.ts')) return null
        if (!code.includes(RESERVE)) throw new Error('principal.ts a changé : la partie n’est plus là où la page la cherche')
        return code.replace(RESERVE, 'Object.assign(window, { inkbox:')
      },
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html.replace(/<meta name="claude:search"[^>]*>/, '<meta name="claude:search" content="La scène d’avant le premier combat d’un jeu 3D, sur le toit d’un parking, rejouée en boucle. On avance ou recule avec une timeline et on change le style du rendu : manga, comics, crayon, anime, gouache, néon et d’autres.">').replace('<title>Inkbox</title>', '<title>La scène du toit</title>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Figtree:wght@500;700&display=swap">').replace('</body>', '<script type="module" src="/outils/toit/toit.ts"></script>\n</body>'),
      },
    },
  ],
  assetsInclude: ['**/*.glb'],
  build: { target: 'es2022', chunkSizeWarningLimit: 2900, emptyOutDir: true },
})
