// Filme la scène du toit du parking, et vérifie en passant : ce qui traverse les voitures, les semelles, les regards, la couleur de l'encre.
// Image par image, avec son vrai son. Rien n'est ajouté au jeu : tout passe par ce que `window.inkbox` expose en développement.
// node filmer-duel.mjs [secondes, 999 pour tout] [sortie.mp4]
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const [jusqua = '999', sortie = 'cinematique.mp4'] = process.argv.slice(2)
const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1920, height: 1080 } })
  try {
    await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
        // Le jeu ne doit pas ouvrir sa sortie son : on lui en donnera une qui s'écrit dans le fichier. Et il dessine plus fin que la vidéo.
    await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } }; Object.defineProperty(window, 'devicePixelRatio', { get: () => 4 / 3 }) })
    await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.duel, null, { timeout: 60000, polling: 100 })
    await p.click('#jouer')
    console.log(await carte(p))
    const recu = p.waitForEvent('download', { timeout: 550000 })
    recu.catch(() => {})
    const t0 = Date.now()
    const r = await p.evaluate(async (jusqua) => {
      const MB = await import('/__mb.mjs')
      const { partie } = window.inkbox
      // Ce qui est garé sur le toit, et la place de chacun : deux boîtes par voiture, la caisse et la cabine.
      const T = await import('/src/ville/grand-quartier/toit-du-parking.ts'), { MODELES } = await import('/src/simulation/rue/modeles.ts')
      const boites = [T.CAMIONNETTE, ...T.GAREES].flatMap((g, i) => { const m = MODELES[g.modele], x = T.TOIT.x + g.a, z = T.TOIT.z + g.b, r = g.cap === 0 ? -m.recul : m.recul, nom = (i ? g.modele + ' ' : 'CAMIONNETTE ') + g.a.toFixed(1) + '/' + g.b
        return [{ nom, x, z, l: m.large / 2, p: m.long / 2, bas: T.TOIT.y, haut: T.TOIT.y + m.capot }, { nom, x, z: z + r, l: m.large / 2 - 0.1, p: m.cabine / 2, bas: T.TOIT.y + m.capot, haut: T.TOIT.y + m.toit }] })
      boites.push({ nom: 'CAGE', x: T.TOIT.x + T.CAGE.a, z: T.TOIT.z + T.CAGE.b, l: T.CAGE.large / 2, p: T.CAGE.long / 2, bas: T.TOIT.y, haut: T.TOIT.y + T.CAGE.haut })
      const dedans = {}, posees = { pieux: 0, autre: 0 }
      const { Fibres } = await import('/src/persos/premier/affichage/formes/fibres.ts'), { Pieux } = await import('/src/persos/premier/affichage/formes/pieux.ts')
      let quoi = 'autre'
      const [poser, avancer] = [Fibres.prototype.poser, Pieux.prototype.avancer]
      Pieux.prototype.avancer = function (...a) { quoi = 'pieux'; try { return avancer.apply(this, a) } finally { quoi = 'autre' } }
      Fibres.prototype.poser = function (i, chemin, ...reste) { const t = partie.scene?.temps; if (t > 0) for (const q of chemin) if (q?.isVector3) { posees[quoi]++; tester(quoi === 'pieux' ? 'pieux' : 'autre encre', q.x, q.y, q.z, t) } return poser.call(this, i, chemin, ...reste) }
      const tester = (quoi, x, y, z, t) => { for (const b of boites) { const f = Math.min(b.l - Math.abs(x - b.x), b.p - Math.abs(z - b.z), y - b.bas, b.haut - y); if (f > 0.03) { const c = quoi + ' dans ' + b.nom; const d = (dedans[c] ??= { de: +t.toFixed(2), a: 0, fond: 0, images: 0 }); d.a = +t.toFixed(2); d.fond = Math.max(d.fond, +f.toFixed(2)); d.images++ } } }
      window.requestAnimationFrame = () => 0
      await new Promise((ok) => setTimeout(ok, 200))
      const demande = () => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set() })
      partie.jeu.corps.placer(-148.5, 13.65, -79, 0)
      await document.fonts.load('104px "Dela Gothic One"', 'LE TRAÎTRE')
      // La nuit tombe, la rue s'éveille, la caméra se pose.
      for (let i = 0; i < 150; i++) { partie.avancer(1 / 30, demande()); partie.dessiner() }
      const nuit = partie.rendu.nuitTombee
      const IPS = 60, HZ = 48000
      const son = new OfflineAudioContext(2, HZ * 66, HZ)
      partie.son.demarrer(son)
      // Le volume se règle dans le jeu, pas pendant la scène : une image de jeu avant qu'elle commence.
      partie.avancer(1 / 60, demande())
      const naturel = !!partie.defi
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
      const racine = document.querySelector('#cinema'), texte = racine.querySelector('.replique'), noir = racine.querySelector('.noir'), carton = racine.querySelector('.carton')
      let cartonDepuis = null
      // Le ressort de la page, cubic-bezier(0.2, 1.6, 0.4, 1), et son fondu ease : ici le temps est celui de la vidéo.
      const courbe = (x1, y1, x2, y2) => (x) => { let [a, b] = [0, 1]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; 3 * (1 - m) ** 2 * m * x1 + 3 * (1 - m) * m * m * x2 + m ** 3 < x ? (a = m) : (b = m) } return 3 * (1 - a) ** 2 * a * y1 + 3 * (1 - a) * a * a * y2 + a ** 3 }
      const [ressort, fondu] = [courbe(0.2, 1.6, 0.4, 1), courbe(0.25, 0.1, 0.25, 1)]
      const bande = parseFloat(getComputedStyle(racine).getPropertyValue('--bande')) / 100 * H
      const composer = () => {
        c.drawImage(toile, 0, 0, L, H)
        c.fillStyle = '#050408'
        c.fillRect(0, 0, L, bande); c.fillRect(0, H - bande, L, bande)
        if (carton?.classList.contains('visible')) {
          cartonDepuis ??= images / IPS
          const d = images / IPS - cartonDepuis, st = getComputedStyle(carton), px = parseFloat(st.fontSize)
          const h = carton.offsetHeight, k = 1.25 - 0.25 * ressort(Math.min(1, d / 0.28))
          c.save(); c.globalAlpha = fondu(Math.min(1, d / 0.16)); c.translate(L / 2, parseFloat(st.top) + h / 2); c.rotate((-2 * Math.PI) / 180); c.scale(k, k)
          c.font = `${st.fontWeight} ${px}px ${st.fontFamily}`; c.letterSpacing = st.letterSpacing; c.textAlign = 'center'; c.textBaseline = 'alphabetic'
          const mot = carton.textContent.toUpperCase(), m = c.measureText(mot), y = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
          c.shadowColor = '#000c'; c.shadowBlur = 0.3 * px; c.fillStyle = '#e8406c'; c.fillText(mot, 0, y); c.shadowColor = 'transparent'; c.shadowBlur = 0
          c.fillText(mot, 0.055 * px, y + 0.055 * px); c.fillStyle = st.color; c.fillText(mot, 0, y); c.restore()
        } else cartonDepuis = null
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
      const os = {}, noms = {}, regards = {}, semelles = [], teintes = []
      // Le point le plus bas de la peau, pas des os : tous les sommets du corps, et ceux que portent les pieds.
      const SOL = 13.6
      const peaux = new Map()
      const plusBas = (acteur) => {
        // La peau n'est pas sous `corps.place`, qui n'a que les os : on en fait une, à partir du même squelette.
        const k = acteur.figurant.corps; let m = peaux.get(k); if (!m) peaux.set(k, (m = k.objet(k.pleins, undefined)))
        k.place.updateMatrixWorld(true); m.updateMatrixWorld(true); m.skeleton.update()
        const { index, drawRange, attributes: { skinIndex, skinWeight } } = m.geometry, vus = new Set(), fin = Math.min(index.count, drawRange.start + drawRange.count)
        for (let i = drawRange.start; i < fin; i++) vus.add(index.getX(i))
        let [corps, pieds] = [9, 9]
        for (const i of vus) {
          const h = m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld).y - SOL
          let [b, w] = [0, -1]; for (let j = 0; j < 4; j++) { const x = skinWeight.getComponent(i, j); if (x > w) { w = x; b = skinIndex.getComponent(i, j) } }
          corps = Math.min(corps, h); if (/^(pied|pointe)[GD]$/.test(m.skeleton.bones[b].name)) pieds = Math.min(pieds, h)
        }
        return [+corps.toFixed(3), +pieds.toFixed(3)]
      }
      // La couleur d'un point du toit dans l'image finale.
      const teinte = (nom, x, z, t) => { const q = V.clone().set(-150.5 + x, 13.6, -82 + z).project(partie.camera.oeil), px = ((q.x + 1) / 2) * L, py = ((1 - q.y) / 2) * H; if (px < 5 || py < 120 || px > L - 5 || py > H - 120) return teintes.push([nom, t, 'hors cadre']); const d = c.getImageData(px - 4, py - 4, 9, 9).data; const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j] / 81; teintes.push([nom, +t.toFixed(2), m.map(Math.round).join(',')]) }
      // Des gros plans qui suivent un os, pris dans l'image finale.
      const zooms = {}
      const serie = (nom, t) => {
        const z = (zooms[nom] ??= []); const i = z.n = (z.n ?? 0) + 1, rang = (i - 1) % 24
        if (rang === 0) z.push(Object.assign(document.createElement('canvas'), { width: 1920, height: 1290 }))
        const g = z.at(-1).getContext('2d'), x = (rang % 4) * 480, y = Math.floor(rang / 4) * 215
        g.drawImage(film, 0, 113, 1920, 854, x, y, 478, 213); g.fillStyle = '#ff0'; g.font = 'bold 20px sans-serif'; g.fillText(t.toFixed(2), x + 6, y + 22)
      }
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
      const traces = [], temps = [], invisibles = []
      let k0 = null, k = 0, images = 0
      const image = async () => {
        partie.avancer(1 / IPS, demande()); partie.dessiner()
        const scene = partie.scene
        if (!scene?.tourne) return k0 === null
        if (k0 === null) k0 = k
        composer()
        const t = images / IPS
        await video.add(t, 1 / IPS)
        if (images % 20 === 0) vignette(scene.temps)
        { const q = scene.temps
          if (((q > 50.05 && q < 50.4) || (q > 50.4 && q < 51.8 && images % 8 === 0) || (q > 53 && q < 53.02)) && scene.acteurs.elle.visible) semelles.push([+q.toFixed(3), plusBas(scene.acteurs.lui), plusBas(scene.acteurs.elle)])
          if (images % 60 === 0) { if (q > 5 && q < 9) teinte('première flaque', -2.8, 0.45, q); if (q > 47.2 && q < 49) teinte('transformation', -8.3, 0.8, q); if (q > 51 && q < 55) { teinte('choc final', -3.3, 0.3, q); teinte('sol nu à côté', -3.3, 4, q) } }
          if (q > 34 && q < 35.8 && images % 4 === 0) serie('lancer', q)
          if (q > 50.06 && q < 52 && images % 6 === 0) serie('glissade', q)
          if (q > 4 && q < 7.2 && images % 9 === 0) serie('arrivee', q)
          if (((q > 1.45 && q < 3.3) || (q > 25.2 && q < 26.15) || (q > 28.7 && q < 29.8) || (q > 31.62 && q < 32.1) || (q > 46.9 && q < 48.3)) && images % 14 === 0) serie('sol', q)
          if (((q > 22.75 && q < 25.7) || (q > 46.8 && q < 49.4)) && images % 14 === 0) zoom('mains', scene, 'lui', 'bassin', 0.75, q)
          // Où pointe son visage, comparé à la tête de l'autre, en degrés.
          for (const qui of ['lui', 'elle']) { const [moi, autre] = [scene.acteurs[qui], scene.acteurs[qui === 'lui' ? 'elle' : 'lui']]; if (!moi.visible || !autre.visible) continue
            const tete = moi.figurant.corps.os('tete'), Q = tete.quaternion.clone(), face = V.clone().set(0, 0, 1).applyQuaternion(moi.droitDevant).applyQuaternion(tete.getWorldQuaternion(Q))
            const vers = V.clone().setFromMatrixPosition(autre.figurant.corps.os('tete').matrixWorld).sub(V.clone().setFromMatrixPosition(tete.matrixWorld)).normalize()
            ;(regards[qui] ??= []).push([+q.toFixed(2), Math.round((face.angleTo(vers) * 180) / Math.PI)]) }
          if (((q > 46.95 && q < 47.65) || (q > 52.55 && q < 53)) && images % 3 === 0) serie('pics', q)
          if (q > 1.6 && q < 25.3 && images % 30 === 0) zoom('bras', scene, 'lui', 'torse', 0.75, q)
          if ((q > 35.6 && q < 37 && images % 8 === 0) || (q > 41.4 && q < 41.6 && images % 6 === 0)) serie('cage', q)
          if (((q > 26.1 && q < 27.35 && images % 8 === 0) || (q > 30.8 && q < 31.4 && images % 6 === 0) || (q > 34.4 && q < 35.2 && images % 5 === 0))) serie('cadre', q)
          if (q > 32.1 && q < 34 && images % 5 === 0) serie('coups', q)
          if (((q > 41.4 && q < 43.6) || (q > 46.7 && q < 47.4) || (q > 49.4 && q < 51)) && images % 6 === 0) serie('final', q) }
        const ligne = []
        for (const qui of ['lui', 'elle']) {
          if (!os[qui]) { os[qui] = []; scene.acteurs[qui].figurant.corps.place.traverse((o) => o.isBone && os[qui].push(o)); noms[qui] = os[qui].map((o) => o.name) }
          for (const o of os[qui]) { V.setFromMatrixPosition(o.matrixWorld); if (scene.acteurs[qui].visible) tester(qui, V.x, V.y, V.z, scene.temps); ligne.push(+V.x.toFixed(4), +V.y.toFixed(4), +V.z.toFixed(4)) }
        }
        { const o = partie.camera.oeil.position; tester('caméra', o.x, o.y, o.z, scene.temps)
          const de = scene.decor, tous = [...de.morceaux.filter((m) => m.libre || m.toupie.lengthSq() > 0), ...de.debris.verre, ...de.debris.beton]
          for (const m of tous) if (m.images[0].visible) tester('débris', m.place.x, m.place.y, m.place.z, scene.temps) }
        traces.push(ligne); temps.push(scene.temps); invisibles.push([scene.acteurs.lui.visible ? 1 : 0, scene.acteurs.elle.visible ? 1 : 0])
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
      return { regards, semelles, teintes, dedans, posees, nuit, naturel, images, k0, codecSon: audio._codec ?? null, sonCrete: crete, sonParSeconde: Array.from({ length: Math.floor(nb / HZ) }, (_, i) => { const d = rendu.getChannelData(0).subarray(n0 + i * HZ, n0 + (i + 1) * HZ); let q = 0, m = 0; for (const e of d) { q += e * e; m = Math.max(m, Math.abs(e)) } return [+Math.sqrt(q / HZ).toFixed(3), +m.toFixed(2)] }), invisibles, sonMoyen: Math.sqrt(carre / nb / 2), dessin: [toile.width, toile.height], octets: out.target.buffer.byteLength, noms, temps, traces, zooms: Object.fromEntries(Object.entries(zooms).map(([k, z]) => [k, z.map((x) => x.toDataURL('image/jpeg', 0.9).split(',')[1])])), planches: planches.map((x) => x.toDataURL('image/jpeg', 0.88).split(',')[1]) }
    }, +jusqua)
    await (await recu).saveAs(sortie)
    fs.mkdirSync('planches', { recursive: true })
    r.planches.forEach((x, i) => fs.writeFileSync(`planches/${sortie}-${i}.jpg`, Buffer.from(x, 'base64')))
    for (const [k, z] of Object.entries(r.zooms)) z.forEach((x, i) => fs.writeFileSync(`planches/${sortie}-${k}-${i}.jpg`, Buffer.from(x, 'base64')))
    fs.writeFileSync(`${sortie}.json`, JSON.stringify({ noms: r.noms, temps: r.temps, traces: r.traces, visibles: r.invisibles }))
    fs.writeFileSync(sortie + '.semelles.json', JSON.stringify(r.semelles)); fs.writeFileSync(sortie + '.regards.json', JSON.stringify(r.regards))
    const { noms, temps, traces, planches, zooms, invisibles, regards, semelles, ...reste } = r
    console.log(JSON.stringify({ ...reste, secondesDeRendu: (Date.now() - t0) / 1000, planches: planches.length, os: noms.lui.join(' '), erreurs: erreurs.slice(0, 5) }))
  } finally { await b.close() }
} finally { await s.fermer() }
