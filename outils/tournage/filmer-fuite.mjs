// Filme la fuite du boss, après le final : les dernières secondes du final (les touches pressées seules), puis toute la fuite.
// node filmer-fuite.mjs [sortie.mp4] [secondes, 999 pour tout]
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const [sortie = 'fuite.mp4', jusqua = '999'] = process.argv.slice(2)
const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1920, height: 1080 } })
  try {
    await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
    await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } }; Object.defineProperty(window, 'devicePixelRatio', { get: () => 4 / 3 }) })
    await p.reload()
    await p.waitForFunction(() => window.inkbox?.partie.duel && window.inkbox.partie.adversaire, null, { timeout: 60000, polling: 100 })
    await p.click('#jouer')
    const gpu = await carte(p)
    console.log(gpu)
    if (/swiftshader/i.test(gpu)) throw new Error('pas de carte graphique : ne pas filmer')
    const recu = p.waitForEvent('download', { timeout: 550000 })
    recu.catch(() => {})
    const r = await p.evaluate(async (jusqua) => {
      const MB = await import('/__mb.mjs')
      const { partie } = window.inkbox
      window.requestAnimationFrame = () => 0
      await new Promise((ok) => setTimeout(ok, 200))
      const demande = () => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set() })
      const avancer = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { partie.avancer(dt, demande()); partie.dessiner() } }
      // Sur le toit, la nuit tombe, puis le combat, mené d'un coup jusqu'au final.
      partie.jeu.corps.placer(-148.5, 13.65, -79, -90)
      avancer(150)
      await partie.affronter()
      // On saute le duel : la cage doit être à terre et la camionnette froissée, comme le jeu les laisse après lui.
      partie.duel.decor.ruiner()
      avancer(30)
      const IPS = 60, HZ = 48000
      const son = new OfflineAudioContext(2, HZ * 90, HZ)
      partie.son.demarrer(son)
      avancer(1, 1 / 60)
      const combat = partie.jeu.boss
      combat.mue = true
      combat.phase = 2
      avancer(60)
      if (!combat.lancerLeFinal(partie.jeu)) throw new Error('pas de final')
      // La scène du final et celle de la fuite se montent pendant le combat : on leur laisse le temps.
      avancer(3)
      const final = partie.scene
      if (!final) throw new Error('le final ne part pas')
      const appuyer = () => { if (partie.scene?.attend) partie.presserDansLaScene() }
      // Jusqu’à trois secondes de sa fin, sans filmer : dans la même boucle que le son, pour que ses bruits ne tombent pas tous à zéro.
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
      // Ce que la toile ne contient pas : les bandes, le noir, les sous-titres, le titre et la barre du boss.
      const racine = document.querySelector('#cinema'), texte = racine.querySelector('.replique'), noir = racine.querySelector('.noir'), carton = racine.querySelector('.carton')
      const barre = document.querySelector('#boss')
      const bande = parseFloat(getComputedStyle(racine).getPropertyValue('--bande')) / 100 * H
      const ecrire = (mot, y, px, couleur, famille, graisse) => { c.font = `${graisse} ${px}px ${famille}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#000c'; c.shadowBlur = 0.3 * px; c.fillStyle = couleur; c.fillText(mot, L / 2, y); c.shadowColor = 'transparent'; c.shadowBlur = 0 }
      const composer = () => {
        c.drawImage(toile, 0, 0, L, H)
        c.fillStyle = '#050408'
        c.fillRect(0, 0, L, bande); c.fillRect(0, H - bande, L, bande)
        if (barre.classList.contains('remplit')) {
          const jauge = barre.querySelector('div'), k = L / innerWidth, j = jauge.getBoundingClientRect()
          const part = new DOMMatrix(getComputedStyle(jauge.querySelector('i')).transform).a
          c.fillStyle = '#000a'; c.fillRect(j.x * k - 3, j.y * k - 3, j.width * k + 6, j.height * k + 6)
          c.fillStyle = getComputedStyle(jauge.querySelector('i')).backgroundColor; c.fillRect(j.x * k, j.y * k, j.width * k * part, j.height * k)
          const nom = barre.querySelector('b'), n = getComputedStyle(nom), r = nom.getBoundingClientRect()
          ecrire(nom.textContent, (r.y + r.height / 2) * k, parseFloat(n.fontSize) * k, n.color, n.fontFamily, n.fontWeight)
        }
        if (carton.classList.contains('visible')) { const st = getComputedStyle(carton), px = parseFloat(st.fontSize) * (L / innerWidth); ecrire(carton.textContent.toUpperCase(), parseFloat(st.top) * (H / innerHeight) + carton.offsetHeight / 2, px, st.color, st.fontFamily, st.fontWeight) }
        c.globalAlpha = +noir.style.opacity || 0; c.fillRect(0, 0, L, H); c.globalAlpha = 1
        if (texte.textContent) { const st = getComputedStyle(texte), px = parseFloat(st.fontSize); ecrire(texte.textContent, H - bande - 0.022 * H - 0.7 * px, px, st.color, st.fontFamily, st.fontWeight) }
      }
      let k = 0, images = 0, k0 = null, echec = null
      const image = async () => {
        if (partie.scene === final && final.instant < 17.5) { appuyer(); partie.avancer(1 / IPS, demande()); return true }
        partie.avancer(1 / IPS, demande()); partie.dessiner()
        if (!partie.scene?.tourne) return k0 === null
        k0 ??= k
        composer()
        await video.add(images / IPS, 1 / IPS)
        images++
        return images / IPS < jusqua
      }
      const suite = () => son.suspend(k / IPS).then(async () => {
        try { if (await image()) { k++; suite() } } catch (e) { echec = e }
        son.resume()
      })
      suite()
      const rendu = await son.startRendering()
      if (echec) throw echec
      const n0 = Math.round((k0 / IPS) * HZ), nb = Math.min(rendu.length - n0, Math.round((images / IPS) * HZ))
      const coupe = new AudioBuffer({ numberOfChannels: 2, length: nb, sampleRate: HZ })
      let crete = 0
      for (const v of [0, 1]) { const d = rendu.getChannelData(v).subarray(n0, n0 + nb); coupe.copyToChannel(d, v); for (const e of d) crete = Math.max(crete, Math.abs(e)) }
      await audio.add(coupe)
      await out.finalize()
      Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([out.target.buffer], { type: 'video/mp4' })), download: 'x.mp4' }).click()
      return { images, sonCrete: +crete.toFixed(3), octets: out.target.buffer.byteLength }
    }, +jusqua)
    await (await recu).saveAs(sortie)
    fs.statSync(sortie)
    console.log(JSON.stringify({ ...r, erreurs: erreurs.slice(0, 5) }))
  } finally { await b.close() }
} finally { await s.fermer() }
