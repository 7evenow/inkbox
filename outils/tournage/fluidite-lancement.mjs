// Le premier lancement de la scène du toit, dans un navigateur neuf : ce que coûtent l'appui sur F et les six premières secondes.
// node fluidite-lancement.mjs [premier|deuxieme] [essais]. Pour comparer deux versions : JEU=autre/copie node fluidite-lancement.mjs premier 1
import { servir, ouvrir } from './commun.mjs'
const [perso = 'premier', essais = '2'] = process.argv.slice(2)
const s = await servir()
try {
  for (let e = 1; e <= +essais; e++) {
    const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 3440, height: 1440 } })
    try {
      if (perso === 'deuxieme') { await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme')); await p.reload() }
      await p.waitForFunction(() => window.inkbox?.partie.duel, null, { timeout: 60000 })
      await p.click('#jouer')
      await p.evaluate(() => { window.__m.images.length = 0; window.inkbox.partie.jeu.corps.placer(-148.5, 13.65, -79, 0) })
      await p.waitForTimeout(3500)
      const qui = await p.evaluate(() => window.inkbox.partie.perso.pret.qui)
      await p.keyboard.press('f')
      await p.waitForFunction(() => window.inkbox.partie.scene?.temps > 6, null, { timeout: 15000, polling: 100 })
      const im = await p.evaluate(() => window.__m.images)
      const k = im.findIndex((i) => i.scene !== null)
      const pire = (l, n = 3) => l.map((i, j) => [i.scene === null ? 'avant' : +i.scene.toFixed(2), +i.dt.toFixed(1), +(l[j - 1]?.cpu ?? 0).toFixed(0), +(l[j - 1]?.gpu ?? 0).toFixed(0)]).sort((a, b) => b[1] - a[1]).slice(0, n)
      console.log(qui, 'essai', e, '· attente avant F', JSON.stringify(pire(im.slice(1, k - 2), 2)), '· appui sur F', JSON.stringify(pire(im.slice(k - 2, k + 5), 1)), '· puis', JSON.stringify(pire(im.slice(k + 3), 4)), erreurs.slice(0, 2).join())
    } finally { await b.close() }
  }
} finally { await s.fermer() }
