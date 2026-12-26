import { describe, expect, it } from 'vitest'
import { PAS } from '../src/simulation/horloge'
import { Rue } from '../src/simulation/rue/rue'
import { CAISSE } from '../src/simulation/rue/voitures'
import { DEPART } from '../src/ville/carrefour'
import { CROISEMENT } from '../src/ville/carrefour'
import { salleEssai } from '../src/ville/salle-essai'
import { RobotDe } from './robots'
import { Pouvoirs } from '../src/simulation/pouvoirs'

const ville = salleEssai()
const { x: X, z: Z, chaussee } = CROISEMENT

/** Un robot posé là, et la rue de sa ville. */
function ici(x: number, y: number, z: number): { robot: RobotDe; rue: Rue } {
  const robot = new RobotDe(new Pouvoirs(), ville)
  robot.jeu.corps.placer(x, y, z, 0)
  return { robot, rue: robot.jeu.rue! }
}

const attendre = (robot: RobotDe, duree: number, regarder: () => void = () => {}): void => {
  for (let i = 0; i < duree / PAS; i++) {
    robot.pas()
    regarder()
  }
}

describe('la rue', () => {
  it('ne bouge que quand il est là', () => {
    const { robot, rue } = ici(0, 0, 0)
    attendre(robot, 2)
    expect(rue.eveillee).toBe(false)
    expect(robot.jeu.terrain.mobiles).toEqual([])
    robot.jeu.corps.placer(DEPART.x, DEPART.y, DEPART.z, 0)
    attendre(robot, 2)
    expect(rue.eveillee).toBe(true)
    expect(robot.jeu.terrain.mobiles.length).toBeGreaterThan(0)
  })

  it('pendant trois minutes, aucune voiture n’en touche une autre, ni un passant, ni ne reste coincée', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const passees = new Set<unknown>()
    const immobiles = new Map<unknown, number>()
    let pire = 0
    attendre(robot, 180, () => {
      const presentes = rue.voitures.toutes.filter(({ attente }) => attente <= 0)
      for (const voiture of presentes) {
        passees.add(voiture.trajet)
        immobiles.set(voiture, voiture.vitesse < 0.1 ? (immobiles.get(voiture) ?? 0) + PAS : 0)
        pire = Math.max(pire, immobiles.get(voiture)!)
        for (const autre of presentes) if (autre !== voiture) expect(Math.hypot(autre.x - voiture.x, autre.z - voiture.z)).toBeGreaterThan(CAISSE.large)
        const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
        for (const { x, z } of rue.passants.tous) {
          const [dx, dz] = [x - voiture.x, z - voiture.z]
          expect(Math.abs(dx * sin + dz * cos) < CAISSE.long / 2 && Math.abs(dx * cos - dz * sin) < CAISSE.large / 2).toBe(false)
        }
      }
    })
    expect(passees.size).toBeGreaterThan(3)
    expect(pire).toBeLessThan(45)
  })

  it('les passants restent sur les trottoirs, sauf aux passages piétons', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const allees = rue.passants.tous.map(({ x, z }) => ({ x, z, loin: 0 }))
    attendre(robot, 90, () => {
      rue.passants.tous.forEach(({ x, z }, n) => {
        const [u, v] = [Math.abs(x - X), Math.abs(z - Z)]
        const surLaRoute = u < chaussee || v < chaussee
        if (surLaRoute) expect(Math.max(u, v)).toBeLessThan(9)
        expect(Math.min(u, v)).toBeLessThan(8.4)
        allees[n]!.loin = Math.max(allees[n]!.loin, Math.hypot(x - allees[n]!.x, z - allees[n]!.z))
      })
    })
    for (const { loin } of allees) expect(loin).toBeGreaterThan(5)
  })

  it('une voiture s’arrête devant lui, et klaxonne s’il reste là', () => {
    const { robot, rue } = ici(X + 2.5, 0.05, Z + 22)
    let klaxons = 0
    let contact = Infinity
    attendre(robot, 25, () => {
      robot.jeu.corps.placer(X + 2.5, 0, Z + 22, 0)
      klaxons += robot.jeu.relever().filter(({ nom }) => nom === 'klaxon').length
      for (const { x, z, attente } of rue.voitures.toutes) if (attente <= 0 && Math.abs(x - X - 2.5) < 1) contact = Math.min(contact, Math.abs(z - Z - 22))
    })
    expect(klaxons).toBeGreaterThan(0)
    expect(contact).toBeGreaterThan(CAISSE.long / 2 + 0.4)
    expect(contact).toBeLessThan(CAISSE.long / 2 + 4)
  })

  it('debout sur un toit, il avance avec la voiture', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const roule = () => rue.voitures.toutes.find(({ attente, vitesse, place }) => attente <= 0 && vitesse > 6 && place > 13 && place < 17)
    while (!roule()) robot.pas()
    const voiture = roule()!
    robot.jeu.corps.placer(voiture.x, 1.55, voiture.z, voiture.cap)
    attendre(robot, 0.4)
    const depart = { x: robot.jeu.corps.x, z: robot.jeu.corps.z }
    attendre(robot, 1.2)
    const { corps } = robot.jeu
    expect(Math.hypot(corps.x - depart.x, corps.z - depart.z)).toBeGreaterThan(3)
    expect(Math.hypot(corps.x - voiture.x, corps.z - voiture.z)).toBeLessThan(2.4)
    expect(corps.y).toBeGreaterThan(0.8)
  })
})
