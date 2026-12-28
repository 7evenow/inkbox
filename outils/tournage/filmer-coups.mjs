// node filmer-coups.mjs [sortie.mp4] [essai]
// Les réactions aux coups : chaque extrait à vitesse réelle avec son son, puis au ralenti, et un vrai passage du combat. La mise en scène des extraits
// vient du script du fil « Ajouter les animations de dégâts » ; le rendu, la carte graphique et le son sont ceux de filmer-duel.mjs.
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const sortie = process.argv[2] ?? 'coups.mp4', essai = process.argv[3] === 'essai'
const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1920, height: 1080 } })
  try {
    await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
    await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } }; Object.defineProperty(window, 'devicePixelRatio', { get: () => 4 / 3 }) })
    await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme')); await p.reload()
    await p.waitForFunction(() => window.inkbox?.partie.adversaire && window.inkbox.partie.prochain?.prete, null, { timeout: 60000, polling: 100 })
    await p.click('#jouer'); console.log(await carte(p))
    const recu = p.waitForEvent('download', { timeout: 500000 }); recu.catch(() => {})
    const t0 = Date.now()
    const r = await p.evaluate(async (essai) => {
      const MB = await import('/__mb.mjs'), { partie: P, reglages } = window.inkbox, J = P.jeu
      window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
      await document.fonts.load('700 34px "Space Grotesk Variable"', 'é')
      const D0 = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
      const c0 = { x: J.corps.x, y: J.corps.y, z: J.corps.z, cap: J.corps.cap }, pluie = reglages.ambiance.pluie
      const IPS = 60, HZ = 48000, [L, H] = [1920, 1080], MAX = 150
      const son = new OfflineAudioContext(2, HZ * MAX, HZ)
      const toile = document.querySelector('#toile'), film = Object.assign(document.createElement('canvas'), { width: L, height: H }), c = film.getContext('2d', { alpha: false })
      c.imageSmoothingQuality = 'high'
      const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
      const video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 9e6, keyFrameInterval: 2 }), audio = new MB.AudioBufferSource({ codec: 'aac', bitrate: 192e3 })
      out.addVideoTrack(video, { frameRate: IPS }); out.addAudioTrack(audio); await out.start()
      const V = P.camera.oeil.position.clone(), planches = {}, peaux = new Map(), hauteurs = {}, journal = []
      const serie = (nom, texte) => { const z = (planches[nom] ??= []); const i = z.n = (z.n ?? 0) + 1, rang = (i - 1) % 24; if (rang === 0) z.push(Object.assign(document.createElement('canvas'), { width: 1920, height: 1620 })); const g = z.at(-1).getContext('2d'), x = (rang % 4) * 480, y = Math.floor(rang / 4) * 270; g.drawImage(film, x, y, 478, 268); g.fillStyle = '#ff0'; g.font = 'bold 20px sans-serif'; g.fillText(texte, x + 6, y + 22) }
      // Le point le plus bas de sa peau, au-dessus du sol : négatif, il s'y enfonce.
      const plusBas = (sol) => { const corps = P.perso.presence.parties.corps; let m = peaux.get(corps); if (!m) peaux.set(corps, (m = corps.objet(corps.pleins, undefined))); corps.place.updateMatrixWorld(true); m.updateMatrixWorld(true); m.skeleton.update(); const g = m.geometry, dr = g.drawRange, fin = Math.min(g.index.count, dr.start + dr.count), vus = new Set(); for (let i = dr.start; i < fin; i++) vus.add(g.index.getX(i)); let [h, qui] = [9, 0]; for (const i of vus) { m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld); if (V.y - sol < h) { h = V.y - sol; qui = i } } const w = g.attributes.skinWeight, k = g.attributes.skinIndex; let [o, p0] = [0, -1]; for (let j = 0; j < 4; j++) if (w.getComponent(qui, j) > p0) { p0 = w.getComponent(qui, j); o = k.getComponent(qui, j) } return [Math.round(h * 1000) / 10, m.skeleton.bones[o].name] }
      const etiquette = (texte, ralenti) => { c.font = '700 34px "Space Grotesk Variable", sans-serif'; c.textBaseline = 'middle'; const mots = ralenti ? texte + '  ·  au ralenti' : texte, w = c.measureText(mots).width; c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(48, H - 118, w + 44, 66); c.fillStyle = '#fffdf6'; c.fillText(mots, 70, H - 84) }
      // ---- Le tournage, une image après l'autre. Rend `garde` : elle va dans la vidéo ; `muet` : sans son.
      async function* extrait(nom, titre, sorte, duree, vite) {
        J.vie.revenir(); const corps = J.corps, boss = J.boss
        if (boss) { boss.script = (function* () { for (;;) yield })(); boss.dangers = []; const { heros } = boss.definition; corps.placer(heros.x - 3, heros.y, heros.z, -Math.PI / 2); Object.assign(boss.boss, { x: heros.x - 8, z: heros.z, vx: 0, vz: 0, cap: Math.PI / 2 }); boss.boss.montrer('Garde lame', 0) }
        else corps.placer(c0.x, c0.y, c0.z, c0.cap)
        J.lancer('course')
        for (let i = 0; i < 50; i++) { P.avancer(1 / 60, D0()); if (i % 10 === 0) P.dessiner() }
        const cap = corps.cap, a = cap + 1.45, sol = P.vue.y, vise = { x: P.vue.x, y: P.vue.y, z: P.vue.z }, h = (hauteurs[nom] ??= {})
        let parti = false
        for (let i = 0, t = 0; t < duree; i++, t += vite / 60) {
          if (!parti && t >= 0.33) {
            parti = true
            const avant = [Math.sin(corps.cap), Math.cos(corps.cap)], gauche = [Math.cos(corps.cap), -Math.sin(corps.cap)]
            if (sorte === 'pics') J.boss.annoncer(J, { genre: 'pieux', large: 1.8, haut: 2.8, degats: 16, force: 1.2, annonce: 0.8, fige: 0.6, vite: 21 }, 14)
            else { const [dx, dz] = sorte === 'dos' ? avant : sorte === 'cote' || sorte === 'balayage' ? [-gauche[0], -gauche[1]] : [-avant[0], -avant[1]]; J.pouvoirs.encaisser(J, dx, dz, 1, sorte === 'cote' || sorte === 'dos' ? 'coup' : sorte) }
          }
          P.camera.lacet = a; P.camera.tangage = 0.12; P.avancer(vite / 60, D0())
          const v = P.vue, oeil = P.camera.oeil, k = 1 - 0.9 ** vite, ky = 1 - 0.94 ** vite
          vise.x += (v.x - vise.x) * k; vise.z += (v.z - vise.z) * k; vise.y += (v.y - vise.y) * ky
          oeil.position.set(vise.x - Math.sin(a) * 5.6, vise.y + 1.7, vise.z - Math.cos(a) * 5.6); oeil.lookAt(vise.x, vise.y + 0.85, vise.z); oeil.fov = 42; oeil.clearViewOffset(); oeil.updateProjectionMatrix(); oeil.updateMatrixWorld()
          P.dessiner()
          const e = J.mouvement === 'encaisser' ? J.pouvoirs.encaissement : null, phase = e?.phase ?? 'libre'
          if (vite === 1 && e && i % 3 === 0) { const [b0, os] = plusBas(sol); const m = (h[phase] ??= { min: 99, max: -99 }); if (b0 < m.min) Object.assign(m, { min: b0, os }); m.max = Math.max(m.max, b0) }
          yield { garde: t > 0.1, muet: vite < 1, texte: titre + (phase === 'sol' ? ' · au sol' : phase === 'releve' ? ' · relevé' : ''), ralenti: vite < 1, vue: vite === 1 && i % 7 === 0 ? [nom, `${t.toFixed(2)} ${phase}`] : null }
        }
      }
      async function* combat() {
        await P.affronter(); reglages.ambiance.pluie = pluie; J.boss.boss.pv = (J.boss.boss.pvMax * 2) / 3
        for (let i = 0; i < 30; i++) { P.avancer(1 / 60, D0()); P.dessiner() }
        let [avant, dernier, n] = ['', 0, 0]; const vus = new Set()
        for (let i = 0; i < 60 * (essai ? 2 : 38); i++) {
          J.vie.revenir(); P.avancer(1 / 60, D0()); P.dessiner()
          const e = J.mouvement === 'encaisser' ? J.pouvoirs.encaissement : null
          if (e && !avant) { journal.push([+(i / 60).toFixed(2), e.sorte, e.de, J.boss.dangers.map((d) => d.genre).join('+')]); vus.add(e.sorte); n++; dernier = i }
          avant = e ? e.sorte : ''
          yield { garde: true, muet: false, texte: 'Vrai combat, phase 2 : le perso ne bouge pas exprès', ralenti: false, vue: (e && i % 8 === 0) || i % 60 === 0 ? ['combat', `${(i / 60).toFixed(2)} ${e ? e.sorte + ' ' + e.phase : ''}`] : null }
          if (vus.size >= 3 && n >= 5 && i > 60 * 16 && i - dernier > 150) break
        }
      }
      async function* tout() {
        for (let i = 0; i < 90; i++) P.avancer(1 / 60, D0())
        await P.affronter(); reglages.ambiance.pluie = 0
        for (let i = 0; i < 90; i++) { P.avancer(1 / 60, D0()); if (i % 10 === 0) P.dessiner() }
        const deux = [['coup', 'Coup normal', 'coup', 1.5], ['cote', 'Coup normal, de côté', 'cote', 1.5], ['bascule', 'Coup imparable : bascule en arrière', 'bascule', 2.7], ['pics', 'Pics au sol : envoi en l’air', 'pics', 3.7], ['balayage', 'Balayage de côté', 'balayage', 2.6]]
        for (const [nom, titre, sorte, duree] of essai ? deux.slice(3, 4) : deux) for (const vite of [1, 0.5]) yield* extrait(nom, titre, sorte, duree, vite)
        yield* combat()
        J.revenir(); P.avancer(1 / 60, D0())
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyP', key: 'p', bubbles: true }))
        for (let i = 0; i < 60 && P.perso.pret.qui !== 'premier'; i++) await new Promise((o) => setTimeout(o, 100))
        if (P.perso.pret.qui !== 'premier') throw new Error('le perso ne change pas')
        J.corps.placer(c0.x, c0.y, c0.z, c0.cap); for (let i = 0; i < 150; i++) { P.avancer(1 / 60, D0()); if (i % 10 === 0) P.dessiner() }
        for (const [nom, titre, sorte, duree] of [['lui-coup', 'Premier perso : coup normal', 'coup', 1.5], ['lui-bascule', 'Premier perso : bascule en arrière', 'bascule', 2.7]]) for (const vite of essai ? [1] : [1, 0.5]) yield* extrait(nom, titre, sorte, duree, vite)
      }
      P.son.demarrer(son)
      const film0 = tout(), gardees = []; let k = 0, echec = null, images = 0
      const suite = () => son.suspend(k / IPS).then(async () => {
        try {
          const { value: im, done } = await film0.next()
          if (!done) {
            if (im.garde) { c.drawImage(toile, 0, 0, L, H); etiquette(im.texte, im.ralenti); await video.add(images / IPS, 1 / IPS); images++; gardees.push([k, im.muet]); if (im.vue) serie(...im.vue) }
            k++; if (k / IPS < MAX - 1) suite()
          }
        } catch (e) { echec = e }
        son.resume()
      })
      suite(); const rendu = await son.startRendering(); if (echec) throw echec
      // Le son des images gardées, bout à bout, avec un fondu de 6 ms à chaque raccord.
      const parImage = HZ / IPS, coupe = new AudioBuffer({ numberOfChannels: 2, length: images * parImage, sampleRate: HZ }); let crete = 0
      for (const v of [0, 1]) { const de = rendu.getChannelData(v), a = coupe.getChannelData(v); gardees.forEach(([q, muet], i) => { if (!muet) a.set(de.subarray(q * parImage, (q + 1) * parImage), i * parImage) }); gardees.forEach(([q, muet], i) => { const av = gardees[i - 1]; if (i && (av[0] !== q - 1 || av[1] !== muet)) for (let j = 0; j < 288; j++) { a[i * parImage + j] *= j / 288; a[i * parImage - 1 - j] *= j / 288 } }); for (const e of a) crete = Math.max(crete, Math.abs(e)) }
      await audio.add(coupe); await out.finalize()
      Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([out.target.buffer], { type: 'video/mp4' })), download: 'x.mp4' }).click()
      return { images, secondes: images / IPS, crete, octets: out.target.buffer.byteLength, journal, hauteurs, planches: Object.fromEntries(Object.entries(planches).map(([n, z]) => [n, z.map((x) => x.toDataURL('image/jpeg', 0.9).split(',')[1])])) }
    }, essai)
    await (await recu).saveAs(sortie)
    fs.mkdirSync('planches', { recursive: true })
    for (const [n, z] of Object.entries(r.planches)) z.forEach((x, i) => fs.writeFileSync(`planches/${sortie}-${n}-${i}.jpg`, Buffer.from(x, 'base64')))
    const { planches, ...reste } = r; console.log(JSON.stringify({ ...reste, rendu: (Date.now() - t0) / 1000, erreurs: erreurs.slice(0, 6) }))
  } finally { await b.close() }
} finally { await s.fermer() }
