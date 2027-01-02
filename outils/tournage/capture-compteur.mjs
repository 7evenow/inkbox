import { servir, ouvrir, carte } from './commun.mjs'
const s = await servir(), { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1280, height: 720 } })
try {
  await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
  await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
  await p.waitForTimeout(3000); await p.screenshot({ path: process.argv[2] + '-accueil.png' })
  await p.click('#jouer'); console.log(await carte(p)); await p.waitForTimeout(4000)
  await p.screenshot({ path: process.argv[2] + '-jeu.png' })
  console.log(await p.textContent('#compteur-images'), erreurs.slice(0, 3))
} finally { await b.close(); await s.fermer() }
