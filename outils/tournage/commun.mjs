import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import http from 'node:http'
/** Le dépôt du jeu, avec ses dépendances installées : `JEU=chemin/vers/inkbox`, ou le dépôt qui contient ce dossier. */
const racine = path.resolve(process.env.JEU ?? path.join(import.meta.dirname, '../..'))
if (!fs.existsSync(path.join(racine, 'node_modules/vite'))) throw new Error(`Pas de jeu installé dans ${racine} : npm ci dans le dépôt, puis JEU=chemin`)
const { createServer } = await import(pathToFileURL(path.join(racine, 'node_modules/vite/dist/node/index.js')))
/** Le jeu servi par Vite en mode développement : c'est lui qui donne `window.inkbox`. */
export async function servir() {
  const s = await createServer({ root: racine, configFile: path.join(racine, 'vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: Number(process.env.PORT_FILM ?? 5199), hmr: false, watch: null } })
  await s.listen()
  return { url: s.resolvedUrls.local[0], fermer: () => s.close() }
}
/** Le Chrome installé, sans fenêtre. Sans option particulière, il dessine avec la carte graphique : `carte(p)` le dit. */
export async function ouvrir(url, { taille, args = [] }) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args })
  const p = await b.newPage({ viewport: taille })
  const erreurs = []
  p.on('pageerror', (e) => erreurs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()))
  await p.addInitScript(() => {
    // Chaque image du jeu est chronométrée : son écart avec la précédente, son temps au processeur, son temps sur la carte.
    const M = (window.__m = { images: [], on: true, gl: null, ext: null, attente: [] })
    const g = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (...a) {
      const c = g.apply(this, a)
      if (this.id === 'toile' && c) { M.gl = c; M.ext = c.getExtension('EXT_disjoint_timer_query_webgl2') }
      return c
    }
    const raf = window.requestAnimationFrame.bind(window)
    let avant = 0
    window.requestAnimationFrame = (f) => raf((t) => {
      if (f.name !== 'image' || !M.on) { avant = t; return f(t) }
      const { gl, ext } = M
      const im = { dt: t - avant, scene: window.inkbox?.partie.scene?.temps ?? null, gpu: null, nettete: window.inkbox?.nettete.valeur }
      avant = t
      const q = ext && gl.createQuery()
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
      const d = performance.now(); f(t); im.cpu = performance.now() - d
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); M.attente.push([q, im]) }
      while (M.attente.length && gl.getQueryParameter(M.attente[0][0], gl.QUERY_RESULT_AVAILABLE)) {
        const [r, i] = M.attente.shift()
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) i.gpu = gl.getQueryParameter(r, gl.QUERY_RESULT) / 1e6
        gl.deleteQuery(r)
      }
      M.images.push(im)
    })
  })
  await p.goto(url)
  await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000 })
  return { b, p, erreurs }
}
export const carte = (p) => p.evaluate(() => { const gl = window.__m.gl; return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) })
export const stats = (v) => { const s = v.filter((x) => x != null).sort((a, b) => a - b); const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2); return s.length ? { n: s.length, moyenne: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2), mediane: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) } : null }

/** De quoi écrire un mp4 dans la page, sans ffmpeg : l'encodeur est celui de Chrome. */
export const mediabunny = () => fs.readFileSync(path.join(import.meta.dirname, 'node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'))

/** Une page vide qui peut lire ces fichiers par leur nom : { '/v.mp4': 'film.mp4' }. Répond aux demandes partielles, sans quoi une vidéo ne se parcourt pas. */
export async function pageDeVideos(fichiers) {
  const lus = Object.fromEntries(Object.entries(fichiers).map(([u, f]) => [u, fs.readFileSync(f)]))
  const s = http.createServer((q, r) => {
    if (q.url === '/mb.mjs') { r.setHeader('content-type', 'text/javascript'); return r.end(mediabunny()) }
    const f = lus[q.url]
    if (!f) { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html>') }
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ''), a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : f.length - 1
    r.writeHead(m ? 206 : 200, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'content-range': `bytes ${a}-${b}/${f.length}` }); r.end(f.subarray(a, b + 1))
  })
  await new Promise((o) => s.listen(0, '127.0.0.1', o))
  const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage()
  await p.goto(`http://127.0.0.1:${s.address().port}/`)
  return { p, fermer: async () => { await b.close(); s.close() } }
}
