const { chromium } = require('playwright')
const dossier = process.argv[2] || '/tmp/essai-boss/l2'
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 960, height: 540 } })
  p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 600)))
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log('C', m.text().slice(0, 600)))
  await p.addInitScript(() => {
    localStorage.setItem('inkbox.perso', 'deuxieme')
    window.__t = 1000
    performance.now = () => window.__t
    window.requestAnimationFrame = () => 1
    Element.prototype.requestPointerLock = () => Promise.resolve()
  })
  await p.goto('http://localhost:4200/')
  await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 120000, polling: 200 })
  await p.evaluate(() => document.querySelector('#jouer').click())
  await p.waitForFunction(() => window.inkbox.partie.adversaire && window.inkbox.partie.duel, null, { timeout: 120000, polling: 200 })
  await p.evaluate(async () => {
    const P = (window.P = inkbox.partie)
    window.__dessiner = P.dessiner.bind(P)
    await P.affronter()
    const J = P.jeu
    const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
    window.__gardees = new Set()
    window.__pas = () => {
      const C = J.boss, c = J.corps
      const demande = { x: 0, y: 0, lacet: 0, tangage: 0, gardees: window.__gardees, enMain: 'clavier' }
      demande.lacet = angle(Math.atan2(C.boss.x - c.x, C.boss.z - c.z) - P.camera.lacet) * 0.2
      J.vie.revenir()
      window.__t += 1000 / 60
      P.avancer(1 / 60, demande)
    }
    window.__jouer = (n) => { for (let i = 0; i < n; i++) __pas() }
    __jouer(30)
  })
  const voir = async (nom) => { await p.evaluate(() => __dessiner()); await p.screenshot({ path: `${dossier}/${nom}.jpg`, type: 'jpeg', quality: 85 }) }
  const jouer = (n) => p.evaluate((n) => __jouer(n), n)
  const etat = () => p.evaluate(() => ({ pv: P.jeu.boss.boss.pv, vol: P.jeu.pouvoirs.resteDeVol.toFixed(2), m: P.jeu.mouvement }))
  console.log(await etat())
  // Une petite.
  await p.evaluate(() => { P.jeu.presser('tir'); __gardees = new Set(['tir']) })
  await jouer(4)
  await p.evaluate(() => (__gardees = new Set()))
  await jouer(4); await voir('petite_a')
  await jouer(4); await voir('petite_b')
  await jouer(8); await voir('petite_c')
  console.log(await etat())
  await jouer(40)
  // La grosse.
  await p.evaluate(() => { P.jeu.presser('tir'); __gardees = new Set(['tir']) })
  await jouer(20); await voir('charge_a')
  await jouer(34); await voir('charge_b')
  console.log(await etat())
  await p.evaluate(() => (__gardees = new Set()))
  await jouer(3); await voir('grosse_a')
  await jouer(5); await voir('grosse_b')
  await jouer(8); await voir('grosse_c')
  console.log(await etat())
  await b.close()
})()
