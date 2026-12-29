/**
 * Construit le hub et ses éditeurs dans `dist/editeur/`, à côté du jeu. Les éditeurs gardent leur propre configuration ;
 * ici seulement s'ajoute la protection des pages qui tiennent la clé GitHub : elles n'exécutent que leur code et ne
 * parlent qu'à leur site et à api.github.com.
 */
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const PROTECTION = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob: https://api.github.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ')

const protege = {
  name: 'protection',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: PROTECTION }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head' },
  ],
}

const outils = fileURLToPath(new URL('..', import.meta.url))
const sortie = fileURLToPath(new URL('../../dist/editeur', import.meta.url))

await build({
  configFile: false,
  root: `${outils}hub`,
  base: './',
  publicDir: false,
  plugins: [protege],
  build: { target: 'es2022', outDir: sortie, emptyOutDir: true },
})
for (const [source, dossier] of [['editeur', 'cinematiques'], ['animations', 'animations']]) {
  await build({ configFile: `${outils}${source}/vite.config.ts`, plugins: [protege], build: { outDir: `${sortie}/${dossier}`, emptyOutDir: true } })
}
