/** Ses six renvois et ses six départs : sa façon d'arriver et de repartir choisit, jamais le hasard, et rien ne claque. */
import { appendFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { filmer, plusSec } from './filmer'
import { type Robot, terrainVague } from './robots'

/** Un toit dont le bord est à z = 40, à 20 m de haut. */
const toit = (x: number, y: number, z: number) => ({ ...terrainVague({ forme: 'boite', x: 0, y: 0, z: 80, largeur: 60, hauteur: 20, profondeur: 80, matiere: 'mur' }), depart: { x, y, z, cap: 0 } })
const IPS = [60, 144]

/** Elle vise le bord depuis là, et part. `cote` : là où il pousse en vol. `quand` : il saute à ce temps-là du bord, en secondes, et `garde` la touche. */
function renvoi(ips: number, loin: number, haut: number, cote = 0, garde = false, quand = 0.26) {
  const y = 20 + haut
  const vise = Math.atan2(20 - y - 1.4, loin) + 0.1
  let choisi = '', vitesse = 0, part = Infinity, saute = false, robotVu: Robot | null = null
  const images = filmer(1.8, (robot, t, i) => {
    robotVu = robot
    if (i === 0) Object.assign(robot.corps, { x: 0, y, z: 40 - loin, auSol: false, vy: 0 })
    const vole = i > 1 // il ne lâche plus le stick
    robot.jeu.diriger(Math.sin(vole ? cote : 0), Math.cos(vole ? cote : 0))
    robot.jeu.regarder(0, vise)
    if (i === 0) robot.jeu.presser('propulsion')
    if (!saute && (robot.jeu.pouvoirs.elan?.reste ?? Infinity) < quand) {
      saute = true
      robot.jeu.presser('saut')
    }
    robot.jeu.garder('saut', saute && garde)
    if (robot.jeu.pouvoirs.renvoi) choisi = `${robot.jeu.pouvoirs.renvoi.genre}${robot.jeu.pouvoirs.renvoi.aGauche ? ' G' : ' D'}`
    if (robot.jeu.mouvement === 'arc' && part === Infinity) [part, vitesse] = [t, Math.atan2(robot.corps.vx, robot.corps.vz)]
  }, { ips, ville: toit(0, y, 40 - loin), avant: 0 })
  const pire = plusSec(images, 0.1)
  if (process.env.MESURES) appendFileSync(process.env.MESURES, `${ips} renvoi ${loin} ${haut} ${cote} : ${choisi} part ${part.toFixed(2)} vers ${vitesse.toFixed(2)} secousse ${((pire.cm * ips) / 60).toFixed(0)} ${pire.os} ${pire.t.toFixed(2)} ${pire.montre}\n`)
  return { images, choisi, part, vers: vitesse, secousse: (pire.cm * ips) / 60, pire, robot: robotVu! as Robot }
}

describe('sa façon d’arriver et de repartir choisit son renvoi', () => {
  const CAS: [string, string, Parameters<typeof renvoi> extends [number, ...infer R] ? R : never][] = [
    ['tout droit : ses deux mains', 'mains', [16, -4]],
    ['d’en haut : pieds joints', 'pieds', [11, 7]],
    ['vers sa gauche : une main', 'main G', [16, -4, 1.3]],
    ['vers sa droite : une main, de l’autre côté', 'main D', [16, -4, -1.3]],
    ['en arrière : ses pieds contre le bord', 'demi-tour', [16, -4, Math.PI]],
    ['saut gardé : vers le ciel', 'ciel', [16, -4, 0, true]],
    ['saut gardé au dernier moment : elle se ravise, vers le ciel', 'ciel', [16, -4, 0, true, 0.1]],
    ['saut gardé, et il pousse en arrière : vers le ciel', 'ciel', [16, -4, Math.PI, true, 0.15]],
    ['tout près : une foulée', 'foulee', [6, -1]],
  ]
  for (const [nom, genre, reste] of CAS) it(nom, () => {
    for (const ips of IPS) {
      const { choisi, part, images, secousse, pire } = renvoi(ips, ...reste)
      expect(choisi).toMatch(new RegExp(`^${genre}`))
      // D'en haut, elle part aussi la tête la première.
      expect(images.some(({ montre }) => montre.includes('Depart bas'))).toBe(genre === 'pieds')
      expect(part).toBeLessThan(1.5)
      expect(images.some(({ montre }) => montre.includes('Renvoi'))).toBe(true)
      expect(secousse, `${ips} images/s, ${pire.os} à ${pire.t.toFixed(2)} s : ${pire.montre}`).toBeLessThan(60)
    }
  })

  it('sans sauter : elle tend ses paumes et se freine, sans rien qui claque', () => {
    for (const ips of IPS) {
      const { choisi, secousse, pire } = renvoi(ips, 16, -4, 0, false, -1)
      expect(choisi).toBe('')
      expect(secousse, `${ips} images/s, ${pire.os} à ${pire.t.toFixed(2)} s : ${pire.montre}`).toBeLessThan(60)
    }
  })

  it('elle repart là où il pousse, même en arrière', () => {
    for (const cote of [1.3, -1.3, Math.PI]) expect(Math.cos(renvoi(60, 16, -4, cote).vers - cote)).toBeGreaterThan(0.98)
  })
})

describe('ce qu’elle faisait et où elle va choisit son départ', () => {
  const CAS: [string, string, { y?: number; court?: boolean; hausse?: number; cap?: number }][] = [
    ['à l’arrêt', 'Depart arret', {}],
    ['en courant', 'Depart course', { court: true }],
    ['en l’air', 'Depart air', { y: 30 }],
    ['très haut', 'Depart haut', { hausse: 1.1 }],
    ['plus bas', 'Depart bas', { y: 40, hausse: -0.8 }],
    ['derrière elle', 'Depart derriere', { court: true, cap: Math.PI }],
  ]
  for (const [nom, attendu, { y, court, hausse = 0.1, cap = 0 }] of CAS) it(nom, () => {
    for (const ips of IPS) {
      const images = filmer(1.6, (robot, _t, i) => {
        if (i === 0 && y) Object.assign(robot.corps, { y, auSol: false })
        const part = i >= Math.round(0.8 * ips)
        robot.jeu.diriger(Math.sin(part ? cap : 0), Math.cos(part ? cap : 0) * (court || part ? 1 : 0))
        if (!court && !cap) robot.jeu.diriger(0, 0)
        robot.jeu.regarder(part ? cap : 0, hausse)
        if (i === Math.round(0.8 * ips)) robot.jeu.presser('propulsion')
      }, { ips })
      const pire = plusSec(images, 0.1)
      if (process.env.MESURES) appendFileSync(process.env.MESURES, `${ips} ${attendu} ${[...new Set(images.map(({ montre }) => montre.match(/Depart[^\d]*/)?.[0]))]} secousse ${((pire.cm * ips) / 60).toFixed(0)} ${pire.os} ${pire.t.toFixed(2)} ${pire.montre}\n`)
      expect(images.some(({ montre }) => montre.includes(attendu))).toBe(true)
      expect((pire.cm * ips) / 60, `${ips} images/s, ${pire.os} à ${pire.t.toFixed(2)} s : ${pire.montre}`).toBeLessThan(60)
    }
  })
})
