// La scène du toit jouée une fois en temps réel, chaque image chronométrée. Rien d'autre ne doit tourner en même temps.
// node fluidite-duel.mjs [largeur] [hauteur]
import fs from 'node:fs'
import { servir, ouvrir, carte, stats } from './commun.mjs'
const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: +(process.argv[2] ?? 3440), height: +(process.argv[3] ?? 1440) } })
  try {
    await p.waitForFunction(() => window.inkbox?.partie.duel, null, { timeout: 60000 })
    await p.waitForTimeout(2500)
    await p.evaluate(() => { window.__montee = window.__m.images.length })
    await p.click('#jouer')
    await p.evaluate(() => { const c = window.inkbox.partie.jeu.corps; c.placer(-148.5, 13.65, -79, 0) })
    await p.waitForTimeout(3500)
    const touche = await p.evaluate(() => !!window.inkbox.partie.defi)
    await p.evaluate(() => { window.__m.on = true })
    await p.keyboard.press('f')
    const partieAvecF = await p.waitForFunction(() => window.inkbox.partie.scene, null, { timeout: 3000 }).then(() => true, () => false)
    if (!partieAvecF) await p.evaluate(() => { if (!window.inkbox.partie.parler()) throw new Error('la scène ne part pas') })
    await p.waitForFunction(() => !window.inkbox.partie.scene, null, { timeout: 100000, polling: 200 })
    await p.waitForTimeout(4000)
    const montee = await p.evaluate(() => window.__montee)
    const { images, dessin } = await p.evaluate(() => { window.__m.on = false; const g = window.__m.gl; return { images: window.__m.images, dessin: [g.drawingBufferWidth, g.drawingBufferHeight] } })
    fs.writeFileSync('scene-duel.json', JSON.stringify(images))
    const v = images.filter((i) => i.scene !== null).slice(1)
    const bilan = (l) => ({ imagesParSeconde: +(1000 * l.length / l.reduce((a, i) => a + i.dt, 0)).toFixed(1), ecart: stats(l.map((i) => i.dt)), processeur: stats(l.map((i) => i.cpu)), carte: stats(l.map((i) => i.gpu)), plusDe17ms: l.filter((i) => i.dt > 17.5).length, plusDe33ms: l.filter((i) => i.dt > 34).length })
    const fin = images.findLastIndex((i) => i.scene !== null)
    const pire = (l, n) => l.map((i) => +i.dt.toFixed(1)).sort((a, b) => b - a).slice(0, n)
    console.log('accueil, pires écarts (ms) :', pire(images.slice(20, montee), 6).join(' '), '· dans les 4 s après la scène :', pire(images.slice(fin + 1), 6).join(' '))
    // Une image prise dans la page, titre compris, pour comparer avec la vidéo. Impossible quand un combat de boss suit la scène : on s'en passe.
    const t = await (async () => {
    await p.setViewportSize({ width: 1920, height: 1080 })
    await p.evaluate(() => { const c = window.inkbox.partie.jeu.corps; c.placer(-148.5, 13.65, -79, 0) })
    await p.waitForFunction(() => window.inkbox.partie.defi, null, { timeout: 8000 })
    await p.evaluate(() => { window.inkbox.partie.parler(); window.inkbox.partie.scene.sauter(53.6) })
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'duel-page.png' })
    return p.evaluate(() => window.inkbox.partie.scene?.temps)
    })().catch(() => null)
    console.log(JSON.stringify({ carte: await carte(p), touche, partieAvecF, dessin, nettete: [...new Set(v.map((i) => i.nettete))], tout: bilan(v), dialogue: bilan(v.filter((i) => i.scene > 0 && i.scene < 28)), combat: bilan(v.filter((i) => i.scene >= 28)), pires: [...v].sort((a, b) => b.dt - a.dt).slice(0, 14).map((i) => { const k = v.indexOf(i); return { a: +i.scene.toFixed(2), dt: +i.dt.toFixed(1), cpuAvant: +(v[k - 1]?.cpu ?? 0).toFixed(1), gpuAvant: +(v[k - 1]?.gpu ?? 0).toFixed(1) } }), imagePriseA: t, erreurs: erreurs.slice(0, 8) }))
  } finally { await b.close() }
} finally { await s.fermer() }
