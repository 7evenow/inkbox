const { chromium } = require('playwright')
const dossier = process.argv[2] || '/tmp/essai-boss/vu'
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
    window.__mode = 'marteler'
    window.__pas = () => {
      const C = J.boss, c = J.corps, boss = C.boss
      const demande = { x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set(), enMain: 'clavier' }
      demande.lacet = angle(Math.atan2(boss.x - c.x, boss.z - c.z) - P.camera.lacet) * 0.12
      const d = Math.hypot(boss.x - c.x, boss.z - c.z)
      J.vie.revenir()
      const g = C.menaceSur(c.x, c.z)
      if (window.__mode === 'marteler') { if (d > 1.5) demande.y = 1; J.presser('poings') }
      else {
        const M = J.adversaires.menace
        if (g && g.temps < 0.3) J.presser('glisse')
        else if (M.attaquant === boss && M.reste < 0.16 && M.reste > 0) J.presser('glisse')
        else if (boss.ouvert && !g) { if (d > 1.6) demande.y = 1; J.presser('poings') }
      }
      window.__t += 1000 / 60
      P.avancer(1 / 60, demande)
    }
  })
  const voir = async (nom) => { await p.evaluate(() => __dessiner()); await p.screenshot({ path: `${dossier}/${nom}.jpg`, type: 'jpeg', quality: 85 }) }
  const jusqua = (f) => p.evaluate((f) => { const fn = eval(f); for (let n = 0; n < 4000; n++) { __pas(); if (fn(P.jeu.boss)) return n } return -1 }, f.toString())
  const voirA = async (nom, f) => { const n = await jusqua(f); if (n >= 0) await voir(nom); console.log(nom, n) }
  await voirA('cercle_annonce', (C) => C.dangers.some((d) => d.genre === 'cercle' && d.age > d.annonce * 0.8))
  await voirA('cercle_vol', (C) => C.dangers.some((d) => d.genre === 'cercle' && d.age > d.annonce + 0.07))
  await p.evaluate(() => (window.__mode = 'parfait'))
  await voirA('parfaite', (C) => C.dangers.some((d) => P.jeu.corps && C.menaceSur(P.jeu.corps.x, P.jeu.corps.z)?.temps < 0.4))
  await voirA('ouvert', (C) => C.boss.ouvert)
  await p.evaluate(() => { for (let i = 0; i < 20; i++) __pas() })
  await voirA('ouvert_b', (C) => C.boss.ouvert)
  await voirA('fondu', (C) => C.boss.fondu)
  await voirA('reparu', (C) => !C.boss.fondu)
  await voirA('pieux', (C) => C.dangers.some((d) => d.genre === 'pieux' && d.age > d.annonce + 0.2))
  await voirA('ruee', (C) => C.dangers.some((d) => d.genre === 'ruee' && d.age > d.annonce + 0.15))
  await b.close()
})()
