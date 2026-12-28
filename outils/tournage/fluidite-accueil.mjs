// Les blocages pendant que l'accueil s'affiche et que la scène du toit se prépare.
// node fluidite-accueil.mjs
import { servir, ouvrir } from './commun.mjs'
const s = await servir()
try { const { b, p } = await ouvrir(s.url, { taille: { width: 3440, height: 1440 } }); try {
  await p.waitForFunction(() => window.inkbox?.partie.prochain?.prete, null, { timeout: 60000, polling: 50 })
  const n = await p.evaluate(() => window.__m.images.length); await p.waitForTimeout(3000)
  const l = await p.evaluate(() => window.__m.images.map((i) => +i.dt.toFixed(1)))
  console.log('prête à l’image', n, 'sur', l.length, '· images au-delà de 12 ms :', JSON.stringify(l.map((d, i) => [i, d]).filter(([, d]) => d > 12)))
} finally { await b.close() } } finally { await s.fermer() }
