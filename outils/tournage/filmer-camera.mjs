// node filmer-camera.mjs [sortie.mp4] [noms] [dynamisme]
// La caméra du jeu en mouvement, telle quelle, sur les parcours de `scenes-camera.mjs`, au format de l'écran large (3440 × 1440).
// `noms` : des parcours, séparés par des virgules ; rien : tous, plus les départs et les virages sans le Dynamisme, pour comparer.
// `dynamisme` : la valeur du réglage pour les parcours nommés. Écrit la vidéo, ses planches (`planches/`) et ce que la caméra a fait (.json).
import fs from 'node:fs'
import path from 'node:path'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
import { PARCOURS } from './scenes-camera.mjs'

const sortie = process.argv[2] ?? 'camera.mp4'
const noms = process.argv[3] ? process.argv[3].split(',') : null
const dose = Number(process.argv[4] ?? 100)
const voulus = noms
  ? noms.map((nom) => ({ nom, dynamisme: dose }))
  : [...PARCOURS.map(({ nom }) => ({ nom, dynamisme: 100 })), { nom: 'departs', dynamisme: 0 }, { nom: 'virages', dynamisme: 0 }]
const scenes = fs.readFileSync(path.join(import.meta.dirname, 'scenes-camera.mjs'))

const s = await servir()
try {
  const { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 1720, height: 720 } })
  try {
    await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
    await p.context().route('**/__scenes.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: scenes }))
    await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } }; Object.defineProperty(window, 'devicePixelRatio', { get: () => 4 / 3 }) })
    fs.mkdirSync('planches', { recursive: true })
    const bilan = []
    // Une vidéo par perso : en changer recharge la page.
    for (const qui of ['premier', 'deuxieme']) {
      const liste = voulus.filter(({ nom }) => PARCOURS.find((x) => x.nom === nom)?.qui === qui)
      if (liste.length === 0) continue
      await p.evaluate((qui) => localStorage.setItem('inkbox.perso', qui), qui)
      await p.reload()
      await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
      await p.click('#jouer')
      console.log(await carte(p))
      const recu = p.waitForEvent('download', { timeout: 500000 }); recu.catch(() => {})
      const r = await p.evaluate(async (liste) => {
        const MB = await import('/__mb.mjs'), { PARCOURS } = await import('/__scenes.mjs'), { partie: P, reglages } = window.inkbox, J = P.jeu
        window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
        await document.fonts.load('700 30px "Space Grotesk Variable"', 'é')
        const D0 = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
        const [L, H] = [1920, 804], toile = document.querySelector('#toile')
        const film = Object.assign(document.createElement('canvas'), { width: L, height: H }), c = film.getContext('2d', { alpha: false })
        c.imageSmoothingQuality = 'high'
        const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
        const video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 10e6, keyFrameInterval: 2 })
        out.addVideoTrack(video, { frameRate: 60 }); await out.start()
        const planches = {}, mesures = []
        let images = 0
        const serie = (nom, texte) => {
          const z = (planches[nom] ??= []), i = (z.n = (z.n ?? 0) + 1) - 1, rang = i % 24
          if (rang === 0) z.push(Object.assign(document.createElement('canvas'), { width: 1920, height: 1206 }))
          const g = z.at(-1).getContext('2d'), x = (rang % 4) * 480, y = Math.floor(rang / 4) * 201
          g.drawImage(film, x, y, 478, 199); g.fillStyle = '#ff0'; g.font = 'bold 18px sans-serif'; g.fillText(texte, x + 6, y + 20)
        }
        for (const { nom, dynamisme } of liste) {
          const parcours = PARCOURS.find((x) => x.nom === nom), cle = `${nom}-${dynamisme}`
          reglages.camera.dynamisme = dynamisme
          J.vie.revenir(); J.corps.placer(...parcours.place)
          for (let i = 0; i < 90; i++) { P.avancer(1 / 60, D0()); if (i % 30 === 0) P.dessiner() }
          P.camera.poser(P.vue, reglages)
          const m = { nom: cle, images: 0, horsChamp: 0, presDuBord: 0, caches: 0, loin: [99, 0], champ: [999, 0], aCoups: [], erreur: null }
          let avant = null, vite = null
          try {
            for (const o of parcours.jouer(J)) {
              const d = D0(), l = P.camera.lacet
              if (o.vers) {
                const n = Math.hypot(...o.vers) || 1, [dx, dz] = [o.vers[0] / n, o.vers[1] / n]
                d.y = dx * Math.sin(l) + dz * Math.cos(l); d.x = dz * Math.sin(l) - dx * Math.cos(l)
              }
              for (const a of o.presser ?? []) J.presser(a)
              d.gardees = new Set(o.gardees ?? [])
              P.avancer(1 / 60, d); P.dessiner()
              const v = P.vue, oeil = P.camera.oeil.position, ou = P.camera.situer(v.x, v.y + 1, v.z)
              const loin = Math.hypot(oeil.x - v.x, oeil.y - v.y - 1, oeil.z - v.z), champ = P.camera.oeil.fov, t = m.images / 60
              m.images++
              m.loin = [Math.min(m.loin[0], loin), Math.max(m.loin[1], loin)]; m.champ = [Math.min(m.champ[0], champ), Math.max(m.champ[1], champ)]
              if (!ou || ou.x < 0.02 || ou.x > 0.98 || ou.y < 0.02 || ou.y > 0.98) m.horsChamp++
              else if (ou.x < 0.25 || ou.x > 0.75 || ou.y < 0.15 || ou.y > 0.85) m.presDuBord++
              const tete = [v.x, v.y + 1.2, v.z], vers = [oeil.x - tete[0], oeil.y - tete[1], oeil.z - tete[2]], long = Math.hypot(...vers)
              if (J.terrain.rayon(...tete, ...vers.map((q) => q / long), long - 0.05, ({ element }) => !element.fin && element.role !== 'invisible' && element.role !== 'limite')) m.caches++
              if (avant) {
                const nv = [(oeil.x - avant[0]) * 60, (oeil.y - avant[1]) * 60, (oeil.z - avant[2]) * 60]
                if (vite) { const saut = Math.hypot(nv[0] - vite[0], nv[1] - vite[1], nv[2] - vite[2]); if (saut > 6) m.aCoups.push([+t.toFixed(2), +saut.toFixed(1), J.mouvement]) }
                vite = nv
              }
              avant = [oeil.x, oeil.y, oeil.z]
              c.drawImage(toile, 0, 0, L, H)
              const texte = `${parcours.titre} · Dynamisme ${dynamisme} %`
              c.font = '700 30px "Space Grotesk Variable", sans-serif'; c.textBaseline = 'middle'
              c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(32, H - 90, c.measureText(texte).width + 36, 56); c.fillStyle = '#fffdf6'; c.fillText(texte, 50, H - 62)
              await video.add(images / 60, 1 / 60); images++
              if (m.images % 20 === 1) serie(cle, `${t.toFixed(1)} s ${J.mouvement} ${loin.toFixed(1)} m ${champ.toFixed(0)}°`)
            }
          } catch (e) { m.erreur = String(e) }
          mesures.push(m)
        }
        await out.finalize()
        Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([out.target.buffer], { type: 'video/mp4' })), download: 'x.mp4' }).click()
        return { secondes: images / 60, mesures, planches: Object.fromEntries(Object.entries(planches).map(([n, z]) => [n, z.map((x) => x.toDataURL('image/jpeg', 0.85).split(',')[1])])) }
      }, liste)
      const fichier = sortie.replace(/\.mp4$/, `-${qui}.mp4`)
      await (await recu).saveAs(fichier)
      for (const [n, z] of Object.entries(r.planches)) z.forEach((x, i) => fs.writeFileSync(`planches/camera-${n}-${i}.jpg`, Buffer.from(x, 'base64')))
      bilan.push({ fichier, secondes: r.secondes, mesures: r.mesures })
    }
    fs.writeFileSync(sortie.replace(/\.mp4$/, '.json'), JSON.stringify(bilan, null, 1))
    console.log(JSON.stringify({ bilan: bilan.map((x) => ({ ...x, mesures: x.mesures.map((m) => ({ ...m, aCoups: m.aCoups.length })) })), erreurs: erreurs.slice(0, 6) }))
  } finally { await b.close() }
} finally { await s.fermer() }
