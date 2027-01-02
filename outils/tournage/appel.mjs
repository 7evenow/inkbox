import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const s = await servir(), { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 960, height: 720 } })
try {
  await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
  await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } } })
  await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
  await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
  await p.click('#jouer'); console.log(await carte(p))
  const recus = []; p.on('download', (d) => recus.push(d))
  await p.evaluate((n) => { window.__nom = n[0]; window.__angle = n[1] }, [process.argv[2], { profil: [6, 0], face: [0.4, 6], dos: [0.4, -6], trois: [4.2, 4.2] }[process.env.ANGLE ?? 'profil']])
  const r = await p.evaluate(async () => {
    const MB = await import('/__mb.mjs'), { partie: P, reglages } = window.inkbox, J = P.jeu
    window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
    const toile = document.querySelector('#toile'), D0 = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
    const IPS = 60, G = P.presence?.parties.gestes ?? P.enJeu.presence.parties.gestes, corps = (P.presence ?? P.enJeu.presence).parties.corps
    const natifs = G.sauts
    // Chaque parcours : [durée, force, touche gardée ?]
    const saut = (f, avant, p = 0.05) => [[avant, f], [p, f, 1], [1.6, f]]
    const SC = { 'eclair': saut(0, 0.6, 1 / 60), 'tape': saut(0, 0.6, 0.08), 'appui': saut(0, 0.6, 0.18), 'tenue': saut(0, 0.6, 0.7),
      'repete': [[0.6, 0], [0.08, 0, 1], [1.1, 0], [0.08, 0, 1], [1.15, 0], [0.08, 0, 1], [1.4, 0]],
      'part': [[0.6, 0], [0.05, 0, 1], [1.2, 1]], 'quart': [[0.6, 0], [0.3, 0, 1], [2.2, 0]] }
    const bilan = {}
    // Une piste droite, plate et libre d'au moins 60 m.
    let piste = null
    const essayer = (c) => {
      J.vie.revenir(); J.corps.placer(...c)
      for (let i = 0; i < 6.5 * 60; i++) { const l = P.camera.lacet, [ux, uz] = [Math.sin(c[3]), Math.cos(c[3])], d = D0(); d.y = ux * Math.sin(l) + uz * Math.cos(l); d.x = uz * Math.sin(l) - ux * Math.cos(l); P.avancer(1 / 60, d); if (i > 20 && (J.mouvement !== 'course' || !P.vue.auSol)) return false }
      return true
    }
    const P0 = [-240, 0, -135, 0]; if (essayer(P0)) piste = P0
    let essais = piste ? 99 : 0
    if (!piste) cherche: for (let x = -240; x <= 240; x += 5) for (let z = -240; z <= 240; z += 15) for (const cap of [0, Math.PI / 2]) {
      const [dx, dz] = [Math.sin(cap), Math.cos(cap)], s0 = J.terrain.sol(x, z, 0.3, 60); if (!s0) continue
      let ok = true
      for (let m = 0; m <= 72 && ok; m += 0.5) { const h = J.terrain.sol(x + dx * m, z + dz * m, 0.3, 60); if (!h || Math.abs(h.hauteur - s0.hauteur) > 0.05) ok = false }
      if (ok && essais++ < 25 && essayer([x, s0.hauteur, z, cap])) { piste = [x, s0.hauteur, z, cap]; break cherche }
    }
    if (!piste) throw new Error('pas de piste')
    for (const [version, liste] of [[window.__nom, Object.keys(SC)]]) {
      for (const nom of liste) {
        J.vie.revenir(); J.corps.placer(...piste); if (nom === 'chute') J.corps.placer(piste[0], piste[1], piste[2], piste[3])
        for (let i = 0; i < 60; i++) P.avancer(1 / 60, D0())
        if (nom.startsWith('chute')) { J.corps.y = piste[1] + 25; J.corps.auSol = false }
        const film = Object.assign(document.createElement('canvas'), { width: 960, height: 720 }), c = film.getContext('2d', { alpha: false })
        const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
        const video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 5e6, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: 60 }); await out.start()
        const vig = [], trace = []; let i = 0, avantGarde = false
        for (const [duree, force, garde] of SC[nom]) for (let k = 0; k < duree * IPS; k++, i++) {
          const d = D0(), l = P.camera.lacet; const [ux, uz] = [Math.sin(piste[3]), Math.cos(piste[3])]; d.y = (ux * Math.sin(l) + uz * Math.cos(l)) * force; d.x = (uz * Math.sin(l) - ux * Math.cos(l)) * force
          if (garde) { if (!avantGarde) J.presser('saut'); d.gardees.add('saut') } avantGarde = !!garde
          P.avancer(1 / 60, d)
          const v = P.vue, o = P.camera.oeil
          o.fov = 16; const [cx, cz] = window.__angle; o.position.set(v.x + cx, v.y + 1.3, v.z + cz); o.lookAt(v.x, v.y + 0.95, v.z); o.updateProjectionMatrix(); o.updateMatrixWorld(true)
          P.dessiner()
          const pistes = [...G.animations.pistes].filter(([, q]) => q.part.valeur > 0.1).map(([n, q]) => `${n} ${q.part.valeur.toFixed(1)}`)
          const pied = ['pointeG', 'pointeD', 'piedG', 'piedD', 'mainG', 'mainD', 'brasG', 'brasD', 'tete'].map((n) => { const e = corps.os(n).matrixWorld.elements; return [e[12], e[13] - v.y, e[14]] })
          trace.push({ t: +(i / 60).toFixed(3), v: +v.vitesse.toFixed(2), vy: +v.vy.toFixed(1), sol: v.auSol, m: v.mouvement, arme: +v.arme.toFixed(2), calque: +G.arme.toFixed(2), garde: !!garde, doigts: +G.doigtsNatifs.toFixed(2), pistes, pied })
          c.drawImage(toile, 0, 0, 960, 720); c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(0, 0, 960, 62); c.fillStyle = '#fff'; c.font = '20px sans-serif'
          c.fillText(`${version} · ${nom} · ${(i / 60).toFixed(2)} s · ${v.vitesse.toFixed(1)} m/s · charge ${v.arme.toFixed(2)} · bras seuls ${G.arme.toFixed(2)}`, 12, 25); c.fillText(pistes.join('  |  '), 12, 51)
          await video.add(i / 60, 1 / 60)
          if (i >= 33 && i < (nom === 'repete' ? 201 : 63)) { const m = Object.assign(document.createElement('canvas'), { width: 384, height: 288 }); m.getContext('2d').drawImage(film, 0, 0, 384, 288); vig.push(m) }
        }
        await out.finalize()
        const pl = Object.assign(document.createElement('canvas'), { width: 384 * 6, height: 288 * Math.ceil(vig.length / 6) }), g = pl.getContext('2d'); vig.forEach((m, k) => g.drawImage(m, (k % 6) * 384, Math.floor(k / 6) * 288))
        const u8 = new Uint8Array(out.target.buffer); let bin = ''; for (let k = 0; k < u8.length; k += 32768) bin += String.fromCharCode(...u8.subarray(k, k + 32768))
        bilan[`${version}-${nom}`.replaceAll(' ', '-')] = { trace, mp4: btoa(bin), planche: pl.toDataURL('image/jpeg', 0.85).split(',')[1] }
      }
    }
    
    bilan.piste = piste; return bilan
  })
  console.log('piste', r.piste); delete r.piste; fs.mkdirSync(''+(process.env.SORTIE)+'', { recursive: true })
  for (const [n, { trace, mp4, planche }] of Object.entries(r)) {
    fs.writeFileSync(`${process.env.SORTIE}/${n}.mp4`, Buffer.from(mp4, 'base64')); fs.writeFileSync(`${process.env.SORTIE}/${n}.jpg`, Buffer.from(planche, 'base64')); fs.writeFileSync(`${process.env.SORTIE}/${n}.json`, JSON.stringify(trace))
    let der = ''; console.log('##', n); for (const x of trace) { const k = x.m + x.pistes.map((q) => q.replace(/ [\d.]+$/, '')).join() + (x.arme > 0); if (k !== der) { der = k; console.log(x.t, x.m, x.v, 'arme', x.arme, 'calque', x.calque, x.pistes.join(' | ')) } }
  }
  console.log('erreurs', erreurs.slice(0, 5))
} finally { await b.close(); await s.fermer() }
