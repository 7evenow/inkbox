/** Filme les chutes des ennemis : `SORTIE=dossier node filmer-chutes.mjs [nom ...]`. `ANCIENNES=1` : leurs anciens gestes. */
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const SORTIE = process.env.SORTIE ?? 'films'
const s = await servir(), { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 960, height: 720 } })
try {
  await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
  await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } } })
  await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
  await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
  await p.click('#jouer'); console.log(await carte(p))
  const r = await p.evaluate(async ({ noms, anciennes }) => {
    const MB = await import('/__mb.mjs'), { partie: P, reglages } = window.inkbox, J = P.jeu
    reglages.adversaires.chute = anciennes ? 1 : 0; reglages.adversaires.attaque = 0
    window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
    const toile = document.querySelector('#toile'), vide = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
    const tous = J.adversaires.mannequins, humain = Number(new URLSearchParams(location.hash.slice(1)).get('n') ?? 57), encre = tous.findIndex((m) => !m.humain)
    const E = (pousse, monte, plus = {}) => ({ genre: 'projette', plie: false, pousse, monte, ...plus })
    const SC = { releve: [E(7, 5, { releve: true }), 3.6], vrille: [E(8, 6, { vol: 'vrille', releve: true }), 2], culbute: [E(9, 7, { vol: 'culbute', releve: true }), 2], balaye: [{ genre: 'fauche', pousse: 2, releve: true }, 2], ko: [E(6, 4), 2, true], poings: [null, 3] }
    const bilan = {}
    for (const nom of noms.length ? noms : Object.keys(SC)) {
      const [effet, duree, ko] = SC[nom], n = humain >= 0 ? humain : encre, lui = tous[n]
      J.vie.revenir(); const la = { ...lui.depart }; J.corps.placer(la.x, la.y ?? 0, la.z - 1.1, 0)
      for (let i = 0; i < 20; i++) P.avancer(1 / 60, vide())
      for (const m of tous) if (m !== lui && !m.absent && Math.hypot(m.x - la.x, m.z - la.z) < 12) m.disparaitre()
      lui.arriver(la.x, J.corps.y, la.z, Math.PI); if (ko) lui.vie = 0
      for (let i = 0; i < 20; i++) P.avancer(1 / 60, vide())
      const film = Object.assign(document.createElement('canvas'), { width: 960, height: 720 }), c = film.getContext('2d', { alpha: false })
      const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() }), video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 5e6, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: 60 }); await out.start()
      const vig = [], vise = { x: lui.x, z: lui.z }
      for (let i = 0; i < duree * 60; i++) {
        if (effet && i === 6) lui.recevoir(effet, 0, 1, 0.08, 0)
        if (!effet && i % 16 === 2) { J.presser('poings'); if (i > 90) J.garder('poings', false) }
        P.avancer(1 / 60, vide())
        vise.x += (lui.x - vise.x) * 0.15; vise.z += (lui.z - vise.z) * 0.15
        const o = P.camera.oeil; o.fov = 36; o.position.set(vise.x + 6, lui.depart ? J.corps.y + 1.5 : 1.5, vise.z + 1); o.lookAt(vise.x, J.corps.y + 0.9, vise.z); o.clearViewOffset?.(); o.updateProjectionMatrix(); o.updateMatrixWorld(true)
        P.dessiner(); c.drawImage(toile, 0, 0, 960, 720); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(`${nom} ${(i / 60).toFixed(2)} ${lui.etat} ${lui.vie}`, 12, 25)
        await video.add(i / 60, 1 / 60)
        if (i >= 4 && i % (duree > 3 ? 8 : 4) === 0 && vig.length < 35) { const m = Object.assign(document.createElement('canvas'), { width: 320, height: 240 }); m.getContext('2d').drawImage(film, 0, 0, 320, 240); vig.push(m) }
      }
      await out.finalize()
      const pl = Object.assign(document.createElement('canvas'), { width: 320 * 7, height: 240 * Math.ceil(vig.length / 7) }), g = pl.getContext('2d'); vig.forEach((m, k) => g.drawImage(m, (k % 7) * 320, Math.floor(k / 7) * 240))
      const u8 = new Uint8Array(out.target.buffer); let bin = ''; for (let k = 0; k < u8.length; k += 32768) bin += String.fromCharCode(...u8.subarray(k, k + 32768))
      bilan[nom] = { mp4: btoa(bin), planche: pl.toDataURL('image/jpeg', 0.85).split(',')[1] }
    }
    return bilan
  }, { noms: process.argv.slice(2), anciennes: process.env.ANCIENNES === '1' })
  fs.mkdirSync(SORTIE, { recursive: true })
  for (const [n, { mp4, planche }] of Object.entries(r)) { fs.writeFileSync(`${SORTIE}/${n}.mp4`, Buffer.from(mp4, 'base64')); fs.writeFileSync(`${SORTIE}/${n}.jpg`, Buffer.from(planche, 'base64')) }
  console.log(Object.keys(r).join(' '), 'erreurs', erreurs.slice(0, 5))
} finally { await b.close(); await s.fermer() }
