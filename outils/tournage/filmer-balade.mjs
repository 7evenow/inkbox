// Filme la première cinématique : la balade des deux persos, du pont au toit.
// Image par image, avec son vrai son. Rien n'est ajouté au jeu : tout passe par ce que `window.inkbox` expose en développement.
// node filmer-balade.mjs [secondes, 999 pour tout] [sortie.mp4]
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const [jusqua = '999', sortie = 'cinematique.mp4'] = process.argv.slice(2)
const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1920, height: 1080 } })
  try {
    await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
    await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
    // Le jeu ne doit pas ouvrir sa sortie son : on lui en donnera une qui s'écrit dans le fichier. Et il dessine plus fin que la vidéo.
    await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } }; Object.defineProperty(window, 'devicePixelRatio', { get: () => 4 / 3 }) })
    await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
    await p.click('#jouer')
    console.log(await carte(p))
    const recu = p.waitForEvent('download', { timeout: 550000 })
    recu.catch(() => {})
    const t0 = Date.now()
    const r = await p.evaluate(async (jusqua) => {
      const MB = await import('/__mb.mjs')
      const { partie } = window.inkbox
      window.requestAnimationFrame = () => 0
      await new Promise((ok) => setTimeout(ok, 200))
      const demande = () => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set() })
      const RENDEZ = { x: -76.2, y: 0.15, z: 54.65 }
      partie.jeu.corps.placer(RENDEZ.x + 1.5, RENDEZ.y, RENDEZ.z, -Math.PI / 2)
      // La nuit tombe, la rue s'éveille, la caméra se pose.
      for (let i = 0; i < 150; i++) { partie.avancer(1 / 30, demande()); partie.dessiner() }
      const nuit = partie.rendu.nuitTombee
      const IPS = 60, HZ = 48000
      const son = new OfflineAudioContext(2, HZ * 85, HZ)
      partie.son.demarrer(son)
      // Le volume se règle dans le jeu, pas pendant la scène : une image de jeu avant qu'elle commence.
      partie.avancer(1 / 60, demande())
      const naturel = partie.invite.rendezVous.proche
      if (!naturel) partie.invite.rendezVous.proche = true
      if (!partie.parler()) throw new Error('la scène ne part pas')
      const toile = document.querySelector('#toile')
      const [L, H] = [1920, 1080]
      const film = Object.assign(document.createElement('canvas'), { width: L, height: H })
      const c = film.getContext('2d', { alpha: false })
      c.imageSmoothingQuality = 'high'
      const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
      const video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 8e6, keyFrameInterval: 2 })
      const audio = new MB.AudioBufferSource({ codec: (await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: HZ, bitrate: 192e3 })) ? 'aac' : 'opus', bitrate: 192e3 })
      out.addVideoTrack(video, { frameRate: IPS }); out.addAudioTrack(audio)
      await out.start()
      const racine = document.querySelector('#cinema'), texte = racine.querySelector('.replique'), noir = racine.querySelector('.noir')
      const bande = parseFloat(getComputedStyle(racine).getPropertyValue('--bande')) / 100 * H
      const composer = () => {
        c.drawImage(toile, 0, 0, L, H)
        c.fillStyle = '#050408'
        c.fillRect(0, 0, L, bande); c.fillRect(0, H - bande, L, bande)
        c.globalAlpha = +noir.style.opacity || 0; c.fillRect(0, 0, L, H); c.globalAlpha = 1
        if (texte.textContent) {
          const st = getComputedStyle(texte), px = parseFloat(st.fontSize)
          c.font = `${st.fontWeight} ${px}px ${st.fontFamily}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = st.color
          const m = c.measureText(texte.textContent), bas = H - bande - 0.022 * H - (1.35 * px) / 2
          const y = bas + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
          for (const [o, f, k] of [[0, 12, '#000a'], [1, 2, '#000']]) { c.shadowOffsetY = o; c.shadowBlur = f; c.shadowColor = k; c.fillText(texte.textContent, L / 2, y) }
          c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0
        }
      }
      // Pour l'examen : une vignette toutes les demi-secondes, et la place de chaque os à chaque image.
      const [vl, vh, col, lig] = [480, 270, 4, 5]
      const planches = []; let planche = null, n = 0
      const vignette = async (t) => {
        const i = n++ % (col * lig)
        if (i === 0) { planche = Object.assign(document.createElement('canvas'), { width: vl * col, height: vh * lig }); planches.push(planche) }
        const g = planche.getContext('2d'), x = (i % col) * vl, y = Math.floor(i / col) * vh
        g.drawImage(film, x, y, vl, vh); g.fillStyle = '#ff0'; g.font = 'bold 20px sans-serif'; g.fillText(t.toFixed(1), x + 6, y + 22)
      }
      const os = {}, noms = {}
      // Des gros plans qui suivent un os, pris dans l'image finale.
      const zooms = {}
      const zoom = (nom, scene, qui, osVu, demi, t) => {
        const z = (zooms[nom] ??= []); const i = z.n = (z.n ?? 0) + 1, rang = (i - 1) % 24
        if (rang === 0) z.push(Object.assign(document.createElement('canvas'), { width: 1920, height: 1280 }))
        const oeil = partie.camera.oeil, p = V.clone().setFromMatrixPosition(scene.acteurs[qui].figurant.corps.os(osVu).matrixWorld)
        const d = p.distanceTo(oeil.position), r = (demi / (d * Math.tan((oeil.fov * Math.PI) / 360))) * (H / 2)
        p.project(oeil); const cx = ((p.x + 1) / 2) * L, cy = ((1 - p.y) / 2) * H
        const g = z.at(-1).getContext('2d'), x = (rang % 6) * 320, y = Math.floor(rang / 6) * 320
        g.drawImage(film, cx - r, cy - r, 2 * r, 2 * r, x, y, 318, 318); g.fillStyle = '#ff0'; g.font = 'bold 22px sans-serif'; g.fillText(t.toFixed(2), x + 6, y + 24)
      }
      const V = partie.camera.oeil.position.clone()
      const traces = [], temps = []
      let k0 = null, k = 0, images = 0
      const image = async () => {
        partie.avancer(1 / IPS, demande()); partie.dessiner()
        const scene = partie.scene
        if (!scene?.tourne) return k0 === null
        if (k0 === null) k0 = k
        composer()
        const t = images / IPS
        await video.add(t, 1 / IPS)
        if (images % 30 === 0) vignette(scene.temps)
        { const q = scene.temps
          if (q > 11.2 && q < 31.2 && images % 25 === 0) zoom('mains', scene, 'lui', 'bassin', 0.36, q)
          if (((q > 17.55 && q < 18.15) || (q > 19.7 && q < 20.7) || (q > 24.65 && q < 25.1)) && images % 5 === 0) zoom('sortie', scene, 'lui', 'bassin', 0.42, q)
          if (q > 7.45 && q < 9.3 && images % 5 === 0) zoom('salut', scene, 'elle', 'tete', 0.45, q) }
        const ligne = []
        for (const qui of ['lui', 'elle']) {
          if (!os[qui]) { os[qui] = []; scene.acteurs[qui].figurant.corps.place.traverse((o) => o.isBone && os[qui].push(o)); noms[qui] = os[qui].map((o) => o.name) }
          for (const o of os[qui]) { V.setFromMatrixPosition(o.matrixWorld); ligne.push(+V.x.toFixed(4), +V.y.toFixed(4), +V.z.toFixed(4)) }
        }
        traces.push(ligne); temps.push(scene.temps)
        images++
        return t < jusqua
      }
      let echec = null
      const suite = () => son.suspend(k / IPS).then(async () => {
        try { if (await image()) { k++; suite() } } catch (e) { echec = e }
        son.resume()
      })
      suite()
      const rendu = await son.startRendering()
      if (echec) throw echec
      const n0 = Math.round((k0 / IPS) * HZ), nb = Math.min(rendu.length - n0, Math.round((images / IPS) * HZ))
      const coupe = new AudioBuffer({ numberOfChannels: 2, length: nb, sampleRate: HZ })
      let crete = 0, carre = 0
      for (const v of [0, 1]) { const d = rendu.getChannelData(v).subarray(n0, n0 + nb); coupe.copyToChannel(d, v); for (const e of d) { crete = Math.max(crete, Math.abs(e)); carre += e * e } }
      await audio.add(coupe)
      await out.finalize()
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([out.target.buffer], { type: 'video/mp4' })), download: 'x.mp4' })
      a.click()
      return { nuit, naturel, images, k0, codecSon: audio._codec ?? null, sonCrete: crete, sonMoyen: Math.sqrt(carre / nb / 2), dessin: [toile.width, toile.height], octets: out.target.buffer.byteLength, noms, temps, traces, zooms: Object.fromEntries(Object.entries(zooms).map(([k, z]) => [k, z.map((x) => x.toDataURL('image/jpeg', 0.9).split(',')[1])])), planches: planches.map((x) => x.toDataURL('image/jpeg', 0.88).split(',')[1]) }
    }, +jusqua)
    await (await recu).saveAs(sortie)
    fs.mkdirSync('planches', { recursive: true })
    r.planches.forEach((x, i) => fs.writeFileSync(`planches/${sortie}-${i}.jpg`, Buffer.from(x, 'base64')))
    for (const [k, z] of Object.entries(r.zooms)) z.forEach((x, i) => fs.writeFileSync(`planches/${sortie}-${k}-${i}.jpg`, Buffer.from(x, 'base64')))
    fs.writeFileSync(`${sortie}.json`, JSON.stringify({ noms: r.noms, temps: r.temps, traces: r.traces }))
    const { noms, temps, traces, planches, zooms, ...reste } = r
    console.log(JSON.stringify({ ...reste, secondesDeRendu: (Date.now() - t0) / 1000, planches: planches.length, os: noms.lui.join(' '), erreurs: erreurs.slice(0, 5) }))
  } finally { await b.close() }
} finally { await s.fermer() }
