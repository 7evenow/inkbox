// bundle.cjs url forme : dans la version construite, G lance chaque finisher, puis il repart. Aucune erreur attendue.
const { chromium } = require('playwright')
const [, , url, forme] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 480, height: 270 } })
  let erreurs = 0
  p.on('pageerror', (e) => { erreurs++; console.log('ERR', e.message) })
  p.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log(m.text().slice(0, 600)) } })
  await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto(url)
  await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 })
  await p.click('#jouer')
  await p.waitForTimeout(200)
  await p.evaluate(() => {
    window.__stop = true
    window.D0 = (y = 0) => ({ x: 0, y, sautGarde: false, glisseGarde: false, fouetGarde: false, encreGardee: false, railGarde: false, frappeGardee: false, armeGardee: false, lacet: 0, tangage: 0 })
    window.V = []
    inkbox.partie.quandArrive = (e) => V.push(e)
    inkbox.reglages.combat.attaque = 0
    inkbox.reglages.combat.parade = 0
  })
  for (const n of [0, 1, 2]) {
    await p.evaluate(([forme, n]) => {
      const P = inkbox.partie, J = P.jeu, c = J.combat
      J.corps.placer(0, 0, -14, Math.PI / 2); P.camera.lacet = Math.PI / 2
      const pose = () => c.mannequins.forEach((m, i) => { m.revenir(); m.x = i ? 60 + i * 3 : 3; m.z = i ? 60 : -14; m.y = 0 })
      pose()
      if (forme !== 'normale') { c.formes.arme = forme; J.demanderFrappe('arme') }
      for (let i = 0; i < 110; i++) P.avancer(1 / 60, D0())
      pose(); J.corps.placer(0, 0, -14, Math.PI / 2)
      const f = c.finisher
      f.barre = 1; f.avec = forme; f.tour[forme] = n; V.length = 0
    }, [forme, n])
    await p.keyboard.press('g')
    const bilan = await p.evaluate(() => {
      const P = inkbox.partie, J = P.jeu, lui = J.combat.mannequins[0]
      const nom = J.combat.finisher.duo?.partition.nom ?? 'aucune scène', eu = []
      let i = 0, fini = 0, vite = 0
      for (; i < 500 && !(fini && i > fini + 90); i++) {
        P.avancer(1 / 60, D0(fini ? 1 : 0))
        for (const e of V) eu.push(e.nom)
        V.length = 0
        if (!fini && eu.includes('finisher fini')) fini = i
        if (fini && i === fini + 30) vite = Math.hypot(J.corps.vx, J.corps.vz)
        if (i % 12 === 0) P.dessiner()
      }
      return `${nom} : fini à ${(fini / 60).toFixed(2)} s, ${eu.filter((e) => e === 'touché').length} touches, vaincu ${eu.includes('coup de grâce')}, repart à ${vite.toFixed(1)} m/s, duo ${J.combat.finisher.duo ? 'encore là' : 'rangé'}`
    })
    console.log(forme, bilan)
  }
  console.log(forme, 'erreurs', erreurs)
  await b.close()
})()
