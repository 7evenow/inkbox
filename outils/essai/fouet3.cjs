// fouet3.cjs url forme : version construite, vraie touche E, la boucle du jeu avancée image par image à 60 par seconde.
const { chromium } = require('playwright')
const [, , url, forme] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 96, height: 54 } })
  let erreurs = 0
  p.on('pageerror', (e) => { erreurs++; console.log('ERR', e.message) })
  p.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log(m.text().slice(0, 600)) } })
  await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); let t = 0, f = null
    window.requestAnimationFrame = (g) => (window.__main ? ((f = g), 0) : r((x) => { t = x; g(x) }))
    window.__pas = (n) => { for (let i = 0; i < n; i++) { const g = f; f = null; t += 1000 / 60; g?.(t) } } })
  await p.goto(url)
  await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 })
  await p.click('#jouer'); await p.waitForTimeout(300)
  await p.evaluate(() => { window.__main = true; window.V = []; const P = inkbox.partie, q = P.quandArrive; P.quandArrive = (e) => { V.push(e.nom + ' ' + (e.coup ?? e.genre ?? '')); q?.(e) }; inkbox.reglages.combat.attaque = 0; inkbox.reglages.combat.parade = 0 })
  await p.waitForTimeout(500)
  for (const [mode, tenue, recul] of [['bref', 5, 0], ['bref', 8, .6], ['gardé', 40, -.6]]) {
    const placer = () => p.evaluate((recul) => { const P = inkbox.partie, J = P.jeu; J.corps.placer(0, 0, -14, Math.PI / 2); P.camera.lacet = Math.PI / 2 + recul
      J.combat.mannequins.forEach((m, i) => { m.revenir(); m.x = i ? 60 + i * 3 : 6.5; m.z = i ? 60 : -14; m.y = 0 }) }, recul)
    await placer()
    if (forme !== 'normale') { await p.evaluate((f) => { inkbox.partie.jeu.combat.formes.arme = f; inkbox.partie.jeu.demanderFrappe('arme'); __pas(60) }, forme); await placer() }
    await p.evaluate(() => { V.length = 0 })
    await p.keyboard.down('e'); await p.evaluate((n) => __pas(n), tenue); await p.keyboard.up('e'); await p.evaluate(() => __pas(50))
    console.log(forme, mode, recul, await p.evaluate(() => { const J = inkbox.partie.jeu, m = J.combat.mannequins[0]; return `${V.join(', ')} | lui x=${J.corps.x.toFixed(1)}, l'autre x=${m.x.toFixed(1)} ${J.mouvement}` }))
  }
  console.log(forme, 'erreurs', erreurs); await b.close()
})()
