/** Une planche des poses d'un perso : `node planche-de-poses.mjs sortie.jpg "Bond:0.1,0.5" "File:0"`. De trois quarts, sur fond du jeu. */
import fs from 'node:fs'
import { servir, ouvrir } from './commun.mjs'
const s = await servir(), { b, p } = await ouvrir(s.url, { taille: { width: 480, height: 480 } })
try {
  await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme')); await p.reload()
  await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 }); await p.click('#jouer')
  const jpg = await p.evaluate(async (demandes) => {
    const P = window.inkbox.partie, J = P.jeu, { gestes: G, corps } = (P.presence ?? P.enJeu.presence).parties, toile = document.querySelector('#toile'); window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
    const vide = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
    J.corps.placer(-240, 0, -135, 0); for (let i = 0; i < 20; i++) P.avancer(1 / 60, vide())
    const poses = demandes.flatMap((d) => { const [nom, places] = d.split(':'); return places.split(',').map((q) => [nom, +q]) }), L = 240
    const pl = Object.assign(document.createElement('canvas'), { width: L * 9, height: L * Math.ceil(poses.length / 9) }), g = pl.getContext('2d')
    poses.forEach(([nom, place], k) => {
      G.animations.vider(); const q = G.animations.piste(nom); q.but = 1; q.place = place; G.animations.couper(0); G.animations.poser(0.01, 1 / 60); corps.place.position.y = 0.9; corps.place.updateMatrixWorld(true)
      const o = P.camera.oeil; o.fov = 26; o.position.set(-240 + 4.6, 2.3, -135 + 2.6); o.lookAt(-240, 1.8, -135); o.clearViewOffset?.(); o.updateProjectionMatrix(); o.updateMatrixWorld(true); P.dessiner()
      const x = (k % 9) * L, y = Math.floor(k / 9) * L; g.drawImage(toile, x, y, L, L); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${nom} ${place}`, x + 4, y + 14)
    })
    return pl.toDataURL('image/jpeg', 0.85).split(',')[1]
  }, process.argv.slice(3))
  fs.writeFileSync(process.argv[2], Buffer.from(jpg, 'base64'))
} finally { await b.close(); await s.fermer() }
