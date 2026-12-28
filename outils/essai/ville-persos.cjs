// Qui pèse le plus à l'image : le perso, les ennemis, le décor. Et ce que coûte la recherche d'un bord pour le fouet dans une grande ville.
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 180 } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto('http://localhost:4200/'); await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 }); await p.click('#jouer'); await p.waitForTimeout(400)
  const peser = () => p.evaluate(() => {
    const P = inkbox.partie, l = []
    P.rendu.scenePerso.updateMatrixWorld(true)
    P.rendu.scenePerso.traverseVisible((o) => { if (!o.isMesh) return; const n = Math.min(o.geometry.drawRange.count, o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.count ?? 1); l.push([o.name || o.parent?.name || o.type, Math.round(n)]) })
    const { corps, adversaires } = P.jeu; const pres = adversaires.mannequins.filter((m) => Math.hypot(m.x - corps.x, m.z - corps.z) < 70).length
    const t = {}; for (const [k, n] of l) { t[k] ??= [0, 0]; t[k][0]++; t[k][1] += n }
    return `${pres} ennemis à moins de 70 m ; ` + JSON.stringify(t)
  })
  console.log('départ', await peser())
  await p.evaluate(() => { const J = inkbox.partie.jeu; const m = J.adversaires.mannequins; let best = 0, qui = m[0]; for (const a of m) { const n = m.filter((c) => Math.hypot(a.x - c.x, a.z - c.z) < 8).length; if (n > best) { best = n; qui = a } } J.corps.placer(qui.x + 3, qui.y, qui.z + 3, Math.PI) }); await p.waitForTimeout(1500)
  console.log('au milieu d’un pack', await peser())
  console.log(await p.evaluate(async () => {
    window.__stop = true
    const J = inkbox.partie.jeu, E = J.ville.elements, { Prises } = await import('/src/simulation/prises.ts'), { chercherUnBord } = await import('/src/persos/premier/simulation/pouvoirs/bord.ts')
    const xs = E.map((e) => e.x), zs = E.map((e) => e.z), L = Math.max(...xs) - Math.min(...xs), H = Math.max(...zs) - Math.min(...zs), g = []
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (const e of E) g.push({ ...e, x: e.x + i * L, z: e.z + j * H })
    const out = []
    for (const [nom, l] of [['salle', E], ['grande ville', g]]) { const prises = new Prises(l), faux = Object.create(J, { prises: { value: prises } }); let a = performance.now(); for (let k = 0; k < 300; k++) chercherUnBord(faux); out.push(`${nom} : ${prises.aretes.length} bords, une recherche ${((performance.now() - a) / 300).toFixed(3)} ms`) }
    return out.join('\n')
  }))
  await b.close()
})()
