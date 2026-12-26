import { describe, expect, it } from 'vitest'
import { PAS } from '../src/simulation/horloge'
import { Rue } from '../src/simulation/rue/rue'
import { CAISSE } from '../src/simulation/rue/voitures'
import { CROISEMENT, DEPART } from '../src/ville/carrefour'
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

  it('pendant dix minutes, aucune voiture n’en touche une autre, ni un passant, ni ne reste coincée', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const passees = new Set<unknown>()
    const immobiles = new Map<unknown, number>()
    let pire = 0
    let dedans = 0
    let renverses = 0
    let proches = Infinity
    attendre(robot, 600, () => {
      const presentes = rue.voitures.toutes.filter(({ attente }) => attente <= 0)
      for (const voiture of presentes) {
        passees.add(voiture.trajet)
        immobiles.set(voiture, voiture.vitesse < 0.1 ? (immobiles.get(voiture) ?? 0) + PAS : 0)
        pire = Math.max(pire, immobiles.get(voiture)!)
        // Une fois entrée dans le croisement, elle en ressort : c'est là que tout se bloquait.
        const { arret, libre } = voiture.trajet
        if (voiture.place > arret + 1 && voiture.place < libre) dedans = Math.max(dedans, immobiles.get(voiture)!)
        for (const autre of presentes) if (autre !== voiture) proches = Math.min(proches, Math.hypot(autre.x - voiture.x, autre.z - voiture.z))
        const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
        for (const { x, z } of rue.passants.tous) {
          const [dx, dz] = [x - voiture.x, z - voiture.z]
          if (Math.abs(dx * sin + dz * cos) < CAISSE.long / 2 && Math.abs(dx * cos - dz * sin) < CAISSE.large / 2) renverses++
        }
      }
    })
    expect(passees.size).toBeGreaterThan(3)
    expect(pire).toBeLessThan(80)
    expect(renverses).toBe(0)
    expect(proches).toBeGreaterThan(CAISSE.large)
    expect(dedans).toBeLessThan(4)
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

/** Quelqu'un qui sait se battre, sans rien d'autre. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}

describe('une agression', () => {
  /** Attend qu'elle éclate. */
  function eclater(): { robot: RobotDe; rue: Rue; eux: RobotDe['jeu']['adversaires']['mannequins'] } {
    const robot = new RobotDe(new Costaud(), ville)
    robot.jeu.corps.placer(X + 7, 0.2, Z + 20, 0)
    const rue = robot.jeu.rue!
    for (let i = 0; i < 60 / PAS && !rue.agression.victime; i++) robot.pas()
    expect(rue.agression.victime).not.toBeNull()
    return { robot, rue, eux: robot.jeu.adversaires.mannequins.filter(({ depart }) => depart.surgit) }
  }

  it('n’arrive jamais devant quelqu’un qui ne sait pas se battre', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    attendre(robot, 70, () => expect(rue.agression.victime).toBeNull())
  })

  it('éclate autour d’un passant, à distance de lui, et les autres s’enfuient', () => {
    const { robot, rue, eux } = eclater()
    const victime = rue.agression.victime!
    expect(robot.jeu.relever().some(({ nom }) => nom === 'agression')).toBe(true)
    expect(Math.hypot(victime.x - robot.jeu.corps.x, victime.z - robot.jeu.corps.z)).toBeGreaterThan(10)
    attendre(robot, 2)
    expect(eux.map(({ etat }) => etat)).toEqual(['garde', 'garde', 'garde'])
    for (const { x, z } of eux) expect(Math.hypot(x - victime.x, z - victime.z)).toBeLessThan(2.6)
    expect(victime.etat).toBe('tremble')
    for (const passant of rue.passants.tous) if (passant !== victime && Math.hypot(passant.x - victime.x, passant.z - victime.z) < 10) expect(passant.etat).toBe('fuit')
  })

  it('il s’approche : ils se retournent contre lui. Battus, le passant le remercie, puis repart', () => {
    const { robot, rue, eux } = eclater()
    const victime = rue.agression.victime!
    attendre(robot, 1)
    robot.jeu.corps.placer(victime.x + (victime.x > X ? -4 : 4), 0.2, victime.z, 0)
    attendre(robot, 0.2)
    expect(rue.agression.engagee).toBe(true)
    expect(robot.jeu.adversaires.menace.enColere).toBe(true)
    robot.jeu.relever()
    for (const lui of eux) lui.recevoir({ genre: 'eclate' } as never, 1, 0, 0, 0)
    attendre(robot, 0.1)
    expect(robot.jeu.relever().some(({ nom }) => nom === 'secouru')).toBe(true)
    expect(victime.etat).toBe('remercie')
    attendre(robot, 5)
    expect(rue.agression.victime).toBeNull()
    expect(victime.etat).not.toBe('remercie')
    // Personne ne se reforme : la rue redevient calme.
    expect(eux.every(({ etat }) => etat === 'défait')).toBe(true)
  })

  it('s’il ne vient pas, ou s’il recommence, tout le monde disparaît', () => {
    const { robot, rue, eux } = eclater()
    attendre(robot, 61)
    expect(rue.agression.victime).toBeNull()
    expect(eux.every(({ etat }) => etat === 'défait')).toBe(true)
    const suite = eclater()
    suite.robot.jeu.revenir()
    expect(suite.rue.agression.victime).toBeNull()
    expect(suite.eux.every(({ etat }) => etat === 'défait')).toBe(true)
  })
})
