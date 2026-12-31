// Les cartes de matière du deuxième perso, sur la vraie carte graphique : chacune seule, puis avec et sans, de jour et de nuit, et ce qu'elles coûtent.
// node cartes.mjs [dossier de sortie]
import fs from 'node:fs'
import path from 'node:path'
import { carte, ouvrir, servir } from './commun.mjs'

const sortie = path.resolve(process.argv[2] ?? 'cartes')
fs.mkdirSync(sortie, { recursive: true })
const srv = await servir()
const { b, p, erreurs } = await ouvrir(srv.url, { taille: { width: 900, height: 1000 } })
try {
  await p.addInitScript(() => { localStorage.setItem('inkbox.perso', 'deuxieme'); window.AudioContext = class { constructor() { throw new Error('muet') } } })
  await p.reload()
  await p.waitForFunction(() => window.inkbox?.partie.duel && window.inkbox.partie.adversaire, null, { timeout: 90000, polling: 100 })
  await p.click('#jouer')
  const gpu = await carte(p)
  console.log(gpu)
  if (/swiftshader/i.test(gpu)) throw new Error('pas de carte graphique : ne pas rendre')
  // La boucle du jeu s'arrête : on avance et on dessine nous-mêmes.
  await p.evaluate(async () => {
    window.requestAnimationFrame = () => 0
    await new Promise((ok) => setTimeout(ok, 200))
    const { partie } = window.inkbox
    const demande = () => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set() })
    const avancer = (n) => { for (let i = 0; i < n; i++) { partie.avancer(1 / 30, demande()); partie.dessiner() } }
    const corps = () => partie.perso.presence.parties.corps
    /** Comme `partie.dessiner`, avec la caméra posée autour de ses hanches. */
    const dessiner = ({ a, d, y, h, f }) => {
      const P = Object.getPrototypeOf(partie)
      partie.dessiner = () => {
        const oeil = partie.camera.oeil, avant = [oeil.position.clone(), oeil.quaternion.clone(), oeil.fov]
        const lui = corps(), os = lui.os('bassin')
        os.updateWorldMatrix(true, false)
        const [x, haut, z] = [os.matrixWorld.elements[12], os.matrixWorld.elements[13] + y, os.matrixWorld.elements[14]]
        const cap = lui.place.rotation.y + (a * Math.PI) / 180
        oeil.position.set(x + Math.sin(cap) * d, haut + h, z + Math.cos(cap) * d)
        oeil.lookAt(x, haut, z)
        oeil.fov = f
        oeil.updateProjectionMatrix()
        oeil.updateMatrixWorld(true)
        P.dessiner.call(partie)
        oeil.position.copy(avant[0]); oeil.quaternion.copy(avant[1]); oeil.fov = avant[2]
        oeil.updateProjectionMatrix(); oeil.updateMatrixWorld(true)
      }
      partie.dessiner()
      delete partie.dessiner
    }
    window.__c = { avancer, corps, dessiner, peser: ([relief, creux, matiere]) => Object.assign(corps().constructor.cartes, { relief, creux, matiere }) }
    avancer(60)
  })

  const VUES = { buste: { a: 25, d: 1.7, y: 0.2, h: 0.15, f: 36 }, pieds: { a: 35, d: 1.6, y: -0.6, h: 0.35, f: 38 }, entier: { a: 30, d: 3, y: 0, h: 0.35, f: 40 }, dos: { a: 205, d: 2.2, y: 0, h: 0.3, f: 38 },
    // Les gros plans : le pull, la ceinture, les chaussures.
    pull: { a: 20, d: 0.95, y: 0.34, h: 0.08, f: 32 }, ceinture: { a: 15, d: 0.8, y: 0.02, h: 0.1, f: 30 }, chaussures: { a: 35, d: 0.85, y: -0.74, h: 0.35, f: 32 } }
  const PESEES = { sans: [0, 0, 0], relief: [1, 0, 0], creux: [0, 1, 0], matiere: [0, 0, 1], tout: [1, 1, 1] }
  const toile = async (nom) => {
    const image = await p.evaluate(() => document.querySelector('#toile').toDataURL('image/png'))
    fs.writeFileSync(path.join(sortie, `${nom}.png`), Buffer.from(image.split(',')[1], 'base64'))
  }
  const serie = async (moment, noms) => {
    for (const [pesee, poids] of noms)
      for (const [vue, ou] of Object.entries(VUES)) {
        // Dessiner et lire la toile dans la même foulée : elle s'efface après l'image.
        const image = await p.evaluate(([poids, ou]) => { window.__c.peser(poids); window.__c.dessiner(ou); window.__c.dessiner(ou); return document.querySelector('#toile').toDataURL('image/png') }, [poids, ou])
        fs.writeFileSync(path.join(sortie, `${moment}-${vue}-${pesee}.png`), Buffer.from(image.split(',')[1], 'base64'))
      }
  }
  // De jour, dans la salle.
  await p.evaluate(() => { window.inkbox.partie.reglages.ambiance.heure = 1; window.__c.avancer(60) })
  await serie('jour', Object.entries(PESEES))
  // De nuit, dans la rue, près d'un réverbère. La nuit tombe peu à peu.
  await p.evaluate(() => {
    const { partie } = window.inkbox
    const c = partie.jeu.corps
    const [lampe] = partie.jeu.ville.lampes.filter((l) => l.y > 1.5 && l.y < 6 && (l.penche ?? 0) >= 60).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))
    c.x = lampe.x + 1.2; c.y = 0.5; c.z = lampe.z + 0.6; c.vx = c.vy = c.vz = 0
    Object.assign(partie.reglages.ambiance, { heure: 4, meteo: 1 })
    window.__c.avancer(240)
  })
  await serie('nuit', [['sans', PESEES.sans], ['tout', PESEES.tout]])
  // Ce que les cartes coûtent : le temps d'une image, carte graphique comprise, avec puis sans.
  const couts = await p.evaluate(() => {
    const { partie } = window.inkbox
    const gl = window.__m.gl, pixel = new Uint8Array(4)
    const mesurer = (poids) => {
      window.__c.peser(poids)
      const temps = []
      for (let i = 0; i < 240; i++) {
        const d = performance.now()
        partie.dessiner()
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (i > 30) temps.push(performance.now() - d)
      }
      return temps.sort((a, b) => a - b)[temps.length >> 1]
    }
    return { sans: mesurer([0, 0, 0]), avec: mesurer([1, 1, 1]) }
  })
  console.log('ms par image (médiane)', couts)
  await toile('dernier')
  fs.writeFileSync(path.join(sortie, 'mesures.json'), JSON.stringify({ gpu, couts, erreurs }, null, 2))
  console.log(erreurs.length ? erreurs.slice(0, 5) : 'aucune erreur', sortie)
} finally {
  await b.close()
  await srv.fermer()
}
