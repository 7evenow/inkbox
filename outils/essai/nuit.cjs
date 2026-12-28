// node nuit.cjs "nom:x,y,z,cap,hausse;..." [attente]
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 960, height: 540 } })
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 900)) }); p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto('http://localhost:4200/'); await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 }); await p.click('#jouer'); await p.waitForTimeout(300)
  await p.evaluate(() => { window.__stop = true })
  for (const vue of process.argv[2].split(';')) {
    const [nom, v] = vue.split(':'), [x, y, z, cap, h = 0] = v.split(',').map(Number)
    const url = await p.evaluate(([x, y, z, cap, h]) => {
      const P = inkbox.partie, d = { x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set(), pressees: [] }
      P.jeu.corps.placer(x, y, z, cap); P.camera.lacet = cap; if (h) P.camera.tangage = h
      const c = P.camera; c.lacet = cap
      for (let i = 0; i < 40; i++) P.avancer(1 / 30, d)
      P.rendu.ambiance.avance = P.rendu.ambiance.zone && x < -54 ? 1 : 0; P.dessiner(); P.dessiner()
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.85)
    }, [x, y, z, (cap * Math.PI) / 180, h])
    require('fs').writeFileSync(`/tmp/essai/n_${nom}.jpg`, Buffer.from(url.split(',')[1], 'base64'))
  }
  await b.close()
})()
