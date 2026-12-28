// node semelles.mjs
// Le point le plus bas de la peau pendant la glissade, sommet par sommet. La scène avance image par image, sans dessin.
import { servir, ouvrir } from './commun.mjs'
const s = await servir()
try { const { b, p } = await ouvrir(s.url, { taille: { width: 640, height: 360 } }); try {
  await p.waitForFunction(() => window.inkbox?.partie.prochain?.prete, null, { timeout: 60000, polling: 50 }); await p.click('#jouer')
  const r = await p.evaluate(async () => {
    const { partie } = window.inkbox; window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 200))
    const d = () => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set() })
    partie.jeu.corps.placer(-148.5, 13.65, -79, 0); for (let i = 0; i < 60; i++) partie.avancer(1 / 30, d())
    if (!partie.parler()) throw new Error('la scène ne part pas')
    const sc = partie.scene, V = partie.camera.oeil.position.clone(), out = [], peau = {}
    const mesurer = (qui) => {
      const c = sc.acteurs[qui].figurant.corps
      const m = (peau[qui] ??= c.objet(c.pleins, undefined)); c.place.updateMatrixWorld(true); m.updateMatrixWorld(true); m.skeleton.update()
      const g = m.geometry, vus = new Set(); const dr = g.drawRange, fin = Math.min(g.index.count, dr.start + dr.count); for (let i = dr.start; i < fin; i++) vus.add(g.index.getX(i))
      let [corps, porte, pieds] = [9, '', 9]
      for (const i of vus) { m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld); const h = V.y - 13.6
        let [o, w] = [0, -1]; for (let j = 0; j < 4; j++) { const x = g.attributes.skinWeight.getComponent(i, j); if (x > w) { w = x; o = g.attributes.skinIndex.getComponent(i, j) } }
        const nom = m.skeleton.bones[o].name; if (h < corps) { corps = h; porte = nom } if (/^(pied|pointe)[GD]$/.test(nom)) pieds = Math.min(pieds, h) }
      return `${(corps * 100).toFixed(1)} (${porte}), semelles ${(pieds * 100).toFixed(1)}`
    }
    let k = 0
    while (partie.scene && sc.temps < 53.1) { partie.avancer(1 / 60, d()); const t = sc.temps; k++
      if ((t > 7 && t < 7.017) || (t > 50.06 && t < 50.3) || (t > 50.3 && t < 51.9 && k % 8 === 0) || (t > 53 && t < 53.017)) out.push(`${t.toFixed(3)} s · lui ${mesurer('lui')} · elle ${mesurer('elle')} cm`) }
    return out
  })
  console.log(r.join('\n'))
} finally { await b.close() } } finally { await s.fermer() }
