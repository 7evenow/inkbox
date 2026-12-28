// Tournage des réactions aux coups (branche claude/project-thread-hwsl78). Serveur : npx vite --port 4200 (mode dev, pour window.inkbox).
// Usage : node video.cjs elle,combat,lui. Pour filmer avec une carte graphique : retirer les arguments swiftshader, et changer le chemin de police de ffmpeg hors Linux.
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process')
const L = 960, H = 540
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  async function page(qui) {
    const p = await b.newPage({ viewport: { width: L, height: H } })
    p.on('pageerror', (e) => console.log('ERR', e.message))
    await p.addInitScript((qui) => { localStorage.setItem('inkbox.perso', qui); const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) }, qui)
    await p.goto('http://localhost:4200/'); await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 90000 }); await p.click('#jouer'); await p.waitForTimeout(1500)
    await p.evaluate(async (qui) => {
      window.__stop = true
      window.D0 = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, sautGarde: false, glisseGarde: false, fouetGarde: false, encreGardee: false, railGarde: false, frappeGardee: false, armeGardee: false, lacet: 0, tangage: 0 })
      const P = inkbox.partie
      inkbox.reglages.ambiance.pluie = 0
      if (qui === 'deuxieme') { for (let i = 0; i < 40 && !P.adversaire; i++) await new Promise((r) => setTimeout(r, 250)); await P.affronter() }
      for (let i = 0; i < 90; i++) P.avancer(1 / 60, D0())
    }, qui)
    return p
  }
  // La toile seule, puis son nom en bas, dessiné sur une copie.
  const poser = (p) => p.evaluate(() => { inkbox.partie.dessiner(); return document.querySelector('#toile').toDataURL('image/jpeg', 0.92) })
  const ecrire = (dos, n, image) => fs.writeFileSync(`${dos}/${String(n).padStart(4, '0')}.jpg`, Buffer.from(image.split(',')[1], 'base64'))
  async function extrait(p, nom, titre, sorte, duree) {
    fs.mkdirSync(nom, { recursive: true })
    await p.evaluate(([sorte]) => {
      const P = inkbox.partie, J = P.jeu, c = J.corps, boss = J.boss
      J.vie.revenir()
      if (boss) { boss.script = (function* () { for (;;) yield })(); boss.dangers = []
        const { heros } = boss.definition; c.placer(heros.x - 3, heros.y, heros.z, -Math.PI / 2); Object.assign(boss.boss, { x: heros.x - 8, z: heros.z, vx: 0, vz: 0, cap: Math.PI / 2 }); boss.boss.montrer('Garde lame', 0) }
      J.lancer('course')
      for (let i = 0; i < 50; i++) P.avancer(1 / 60, D0())
      window.__sorte = sorte; window.__cap = c.cap; const v = P.vue; window.__vise = { x: v.x, y: v.y, z: v.z }
    }, [sorte])
    let n = 0
    for (let i = 0; i < duree; i++) {
      await p.evaluate((i) => {
        const P = inkbox.partie, J = P.jeu, c = J.corps, s = window.__sorte
        if (i === 20) {
          const avant = [Math.sin(c.cap), Math.cos(c.cap)], gauche = [Math.cos(c.cap), -Math.sin(c.cap)]
          if (s === 'pics' || s === 'croissant') {
            const d = s === 'pics' ? { genre: 'pieux', large: 1.8, haut: 2.8, degats: 16, force: 1.2, annonce: 0.8, fige: 0.6, vite: 21 } : { genre: 'vague', large: 3, haut: 2.4, degats: 14, force: 1.3, annonce: 0.7, fige: 0.5, vite: 24 }
            J.boss.annoncer(J, d, 14)
          } else {
            const [dx, dz] = s === 'dos' ? avant : s === 'cote' || s === 'balayage' ? [-gauche[0], -gauche[1]] : [-avant[0], -avant[1]]
            J.pouvoirs.encaisser(J, dx, dz, 1, s === 'cote' || s === 'coup' ? 'coup' : s)
          }
        }
        P.camera.lacet = window.__cap + 1.45; P.camera.tangage = 0.12
        P.avancer(1 / 60, D0())
        const v = P.vue, oeil = P.camera.oeil, V = window.__vise
        V.x += (v.x - V.x) * 0.1; V.z += (v.z - V.z) * 0.1; V.y += (v.y - V.y) * 0.06
        const a = window.__cap + 1.45
        oeil.position.set(V.x - Math.sin(a) * 5.6, V.y + 1.7, V.z - Math.cos(a) * 5.6)
        oeil.lookAt(V.x, V.y + 0.85, V.z); oeil.fov = 42; oeil.clearViewOffset(); oeil.updateProjectionMatrix(); oeil.updateMatrixWorld()
      }, i)
      if (i % 2 === 0 && i >= 6) ecrire(nom, n++, await poser(p))
    }
    monter(nom, titre)
  }
  function monter(nom, titre) {
    fs.writeFileSync(`${nom}.txt`, titre)
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${nom}/%04d.jpg`, '-vf', `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:textfile=${nom}.txt:x=24:y=h-52:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=10`, '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', `${nom}.mp4`])
    console.log(nom, 'fait')
  }
  const voulu = (process.argv[2] || 'elle,combat,lui').split(',')
  if (voulu.includes('elle')) {
    const p = await page('deuxieme')
    await extrait(p, 'e1', 'Coup normal : elle recule et trébuche', 'coup', 100)
    await extrait(p, 'e2', 'Coup de côté : elle est bousculée', 'cote', 100)
    await extrait(p, 'e3', 'Coup imparable ou gros coup : elle bascule', 'bascule', 170)
    await extrait(p, 'e4', 'Pics au sol : envoyée en l’air', 'pics', 230)
    await extrait(p, 'e5', 'Balayage de côté : fauchée', 'balayage', 170)
    await p.close()
  }
  if (voulu.includes('combat')) {
    // Le vrai combat, sa caméra, elle qui ne bouge pas. Un premier passage trouve les instants, le second les filme.
    const rejouer = async (p) => p.evaluate(() => { const J = inkbox.partie.jeu; J.boss.boss.pv = J.boss.boss.pvMax * 2 / 3 })
    const pas = (p, i) => p.evaluate(() => { const P = inkbox.partie, J = P.jeu; J.vie.revenir(); P.avancer(1 / 60, D0()); return J.mouvement === 'encaisser' ? J.pouvoirs.encaissement.sorte : '' })
    let p = await page('deuxieme'); await rejouer(p)
    const chocs = []
    let avant = ''
    for (let i = 0; i < 60 * 60; i++) { const s = await pas(p, i); if (s && !avant) chocs.push([i, s]); avant = s }
    console.log('chocs', JSON.stringify(chocs))
    await p.close()
    const choisis = []
    for (const veut of ['balayage', 'envol', 'bascule', 'coup']) { const un = chocs.find(([i, s]) => s === veut && i > 200 && !choisis.some(([j]) => Math.abs(i - j) < 250)); if (un) choisis.push(un); if (choisis.length === 3) break }
    choisis.sort((a, b) => a[0] - b[0])
    p = await page('deuxieme'); await rejouer(p)
    fs.mkdirSync('c', { recursive: true })
    let n = 0
    const fin = choisis.length ? choisis.at(-1)[0] + 120 : 0
    for (let i = 0; i < fin; i++) {
      await pas(p, i)
      if (i % 2 === 0 && choisis.some(([j]) => i >= j - 70 && i < j + 120)) ecrire('c', n++, await poser(p))
    }
    monter('c', 'En vrai combat, phase 2 (elle ne bouge pas exprès)')
    await p.close()
  }
  if (voulu.includes('lui')) {
    const p = await page('premier')
    await extrait(p, 'l1', 'Le premier perso : coup normal', 'coup', 90)
    await extrait(p, 'l2', 'Le premier perso : bascule', 'bascule', 170)
    await p.close()
  }
  await b.close()
})()
