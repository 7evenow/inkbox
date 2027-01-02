/** Lance une expression dans le jeu et affiche le résultat : `node sonder.mjs "expression"`. P : la partie, J : le jeu. `IMAGE=fichier` : ce qu'on voit après. */
import { servir, ouvrir } from './commun.mjs'
const s = await servir(), { b, p } = await ouvrir(s.url, { taille: { width: 960, height: 720 } })
try {
  await p.evaluate((qui) => localStorage.setItem('inkbox.perso', qui), process.env.PERSO ?? 'deuxieme'); await p.reload()
  await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 }); await p.click('#jouer')
  console.log(JSON.stringify(await p.evaluate(async (texte) => { const P = window.inkbox.partie, J = P.jeu; window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300)); return await new Function('P', 'J', `return (async () => { ${texte} })()`)(P, J) }, process.argv[2]), null, 1))
  if (process.env.IMAGE) await p.locator('#toile').screenshot({ path: process.env.IMAGE })
} finally { await b.close(); await s.fermer() }
