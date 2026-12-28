const { chromium } = require('playwright')
const fs = require('fs')
const dossier = process.argv[2] || '/tmp/essai-boss/img'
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
    window.__pas = () => {
      const C = J.boss
      const demande = { x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set(), enMain: 'clavier' }
      if (C) {
        const { boss } = C, c = J.corps
        demande.lacet = angle(Math.atan2(boss.x - c.x, boss.z - c.z) - P.camera.lacet) * 0.12
        const g = C.menaceSur(c.x, c.z, 0.05)
        const M = J.adversaires.menace
        if (g && g.temps < 0.3) J.presser('glisse')
        else if (M.attaquant === boss && M.reste < 0.16 && M.reste > 0) J.presser('glisse')
        else if (boss.ouvert && !g) {
          const d = Math.hypot(boss.x - c.x, boss.z - c.z)
          if (d > 1.6) demande.y = 1
          J.presser(Math.floor(J.temps * 3) % 2 ? 'poings' : 'pieds')
        }
      }
      window.__t += 1000 / 60
      P.avancer(1 / 60, demande)
    }
    // Ce qu'on veut voir, et quand.
    window.__voulu = {
      debut: (C) => C.temps > 0.6,
      vague_annonce: (C) => C.dangers.some((d) => d.genre === 'vague' && d.age > d.annonce * 0.75 && d.age < d.annonce),
      vague_vol: (C) => C.dangers.some((d) => d.genre === 'vague' && d.age > d.annonce + 0.14),
      pieux_annonce: (C) => C.dangers.some((d) => d.genre === 'pieux' && d.age > d.annonce * 0.85 && d.age < d.annonce),
      pieux_vol: (C) => C.dangers.some((d) => d.genre === 'pieux' && d.age > d.annonce + 0.35),
      ruee_annonce: (C) => C.dangers.some((d) => d.genre === 'ruee' && d.age > d.annonce * 0.85 && d.age < d.annonce),
      ruee_vol: (C) => C.dangers.some((d) => d.genre === 'ruee' && d.age > d.annonce + 0.12),
      vrille: () => J.pouvoirs.combat.vrille && J.pouvoirs.combat.vrille.place > 0.3,
      entaille: () => J.adversaires.menace.attaquant && J.adversaires.menace.reste < 0.3,
      decouvert: (C) => C.boss.ouvert && J.pouvoirs.frappe,
      fin: (C) => C.depuisLaFin > 0.7,
      avale: (C) => C.depuisLaFin > 1.3,
    }
  })
  const faits = new Set()
  for (let i = 0; i < 200; i++) {
    const noms = await p.evaluate((faits) => {
      for (let n = 0; n < 6000; n++) {
        __pas()
        const C = P.jeu.boss
        if (!C) return ['__fini']
        const vus = Object.entries(__voulu).filter(([nom, f]) => !faits.includes(nom) && f(C)).map(([nom]) => nom)
        if (vus.length) { __dessiner(); return vus }
      }
      return ['__rien']
    }, [...faits])
    if (noms[0].startsWith('__')) { console.log(noms[0]); break }
    await p.screenshot({ path: `${dossier}/${noms[0]}.jpg`, type: 'jpeg', quality: 85 })
    noms.forEach((n) => faits.add(n))
    console.log(noms.join(' '))
  }
  await b.close()
})()
