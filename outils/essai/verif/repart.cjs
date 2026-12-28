// repart.cjs url forme : après chaque finisher, il pousse le manche. Au bout de combien de temps bouge-t-il ?
const { chromium } = require('playwright')
const [, , url, forme] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 320, height: 180 } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto(url)
  await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 })
  await p.click('#jouer'); await p.waitForTimeout(200)
  const bilans = await p.evaluate((forme) => {
    window.__stop = true
    const D0 = (y = 0) => ({ x: 0, y, sautGarde: false, glisseGarde: false, fouetGarde: false, encreGardee: false, railGarde: false, frappeGardee: false, armeGardee: false, lacet: 0, tangage: 0 })
    const V = []; const P = inkbox.partie, J = P.jeu, c = J.combat
    P.quandArrive = (e) => V.push(e)
    inkbox.reglages.combat.attaque = 0; inkbox.reglages.combat.parade = 0
    return [0, 1, 2].map((n) => {
      J.corps.placer(0, 0, -14, Math.PI / 2); P.camera.lacet = Math.PI / 2
      const pose = () => c.mannequins.forEach((m, i) => { m.revenir(); m.x = i ? 60 + i * 3 : 3; m.z = i ? 60 : -14; m.y = 0 })
      pose()
      if (forme !== 'normale') { c.formes.arme = forme; J.demanderFrappe('arme') }
      for (let i = 0; i < 110; i++) P.avancer(1 / 60, D0())
      pose(); J.corps.placer(0, 0, -14, Math.PI / 2)
      const f = c.finisher
      f.barre = 1; f.avec = forme; f.tour[forme] = n; V.length = 0
      J.demanderFinisher()
      const nom = f.duo.partition.nom
      let i = 0, fini = 0, bouge = 0, plein = 0, la = null
      for (; i < 600 && !(fini && i > fini + 120); i++) {
        P.avancer(1 / 60, D0(fini ? 1 : 0))
        if (!fini && V.some((e) => e.nom === 'finisher fini')) { fini = i; la = [J.corps.x, J.corps.z] }
        if (fini && !bouge && Math.hypot(J.corps.x - la[0], J.corps.z - la[1]) > 0.3) bouge = i
        if (fini && !plein && J.mouvement === 'course' ) plein = i
      }
      return `${nom} : bouge ${((bouge - fini) / 60).toFixed(2)} s après la fin, ${Math.hypot(J.corps.x - la[0], J.corps.z - la[1]).toFixed(1)} m en 2 s, mouvement ${J.mouvement}`
    })
  }, forme)
  console.log(bilans.join('\n'))
  await b.close()
})()
