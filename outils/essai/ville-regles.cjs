// La même salle, reposée 1, 16 et 64 fois : ce que coûtent les règles du jeu, puis ce qu'on dessinerait en ne gardant que les quartiers devant la caméra.
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 180 } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto('http://localhost:4200/'); await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 }); await p.click('#jouer'); await p.waitForTimeout(300)
  console.log(await p.evaluate(async (quoi) => {
    window.__stop = true
    const out = [], V = inkbox.partie.jeu.ville, E = V.elements
    const { Jeu } = await import('/src/simulation/jeu.ts'), { PERSOS } = await import('/src/persos/tous.ts'), { Pouvoirs } = await import('/src/simulation/pouvoirs.ts'), { reglagesDeDepart, valeursDeDepart } = await import('/src/reglages.ts')
    const xs = E.map((e) => e.x), zs = E.map((e) => e.z), L = Math.max(...xs) - Math.min(...xs), H = Math.max(...zs) - Math.min(...zs)
    const grande = (n) => { const g = [], m = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { for (const e of E) g.push({ ...e, x: e.x + i * L, z: e.z + j * H }); for (const q of V.mannequins ?? []) m.push({ ...q, x: q.x + i * L, z: q.z + j * H, ...(q.groupe === undefined ? {} : { groupe: q.groupe + 1000 * (i * n + j) }) }) } return { ...V, elements: g, mannequins: m } }
    for (const qui of ['premier', 'deuxieme']) for (const n of [1, 4, 8]) {
      const f = PERSOS[qui], jeu = new Jeu(grande(n), reglagesDeDepart(), f.pouvoirs?.(valeursDeDepart(f.reglages ?? {})) ?? new Pouvoirs())
      const duree = []; jeu.diriger(0, 1)
      for (let k = 0; k < 2400; k++) { if (k % 90 === 0) { jeu.presser('saut'); jeu.ordres.sautGarde = true } if (k % 90 === 30) jeu.ordres.sautGarde = false; if (k % 240 === 0) { const a = k / 240 * 0.9; jeu.diriger(Math.sin(a), Math.cos(a)) } const a = performance.now(); jeu.pas(); duree.push(performance.now() - a); jeu.relever() }
      duree.splice(0, 200); duree.sort((x, y) => x - y)
      out.push(`${qui} ×${n * n} : ${jeu.adversaires.mannequins.length} ennemis, ${jeu.prises.aretes.length} bords, un pas ${(duree.reduce((s, x) => s + x, 0) / duree.length).toFixed(3)} ms en moyenne, ${duree[Math.floor(duree.length * 0.99)].toFixed(3)} au pire 1 %`)
    }
    return out.join('\n')
  }))
  await b.close()
})()
