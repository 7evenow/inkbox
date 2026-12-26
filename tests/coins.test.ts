import { describe, expect, it } from 'vitest'
import type { Mannequin } from '../src/simulation/adversaires/mannequin'
import { PAS } from '../src/simulation/horloge'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import type { Coin } from '../src/simulation/rue/coins'
import { PLEINE } from '../src/simulation/vie'
import { salleEssai } from '../src/ville/salle-essai'
import { RobotDe } from './robots'

const ville = salleEssai()

/** Quelqu'un qui sait se battre, sans rien d'autre. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}

const attendre = (robot: RobotDe, duree: number, regarder: () => void = () => {}): void => {
  for (let i = 0; i < duree / PAS; i++) {
    robot.pas()
    regarder()
  }
}
/** Il arrive à cette distance d'un coin, du côté de la rue. */
function venir(numero: number, loin: number, robot = new RobotDe(new Costaud(), ville)): { robot: RobotDe; coin: Coin; eux: Mannequin[] } {
  const coin = robot.jeu.rue!.coins.tous[numero]!
  robot.jeu.corps.placer(coin.x + Math.sin(coin.cap) * loin, 0.2, coin.z + Math.cos(coin.cap) * loin, 0)
  attendre(robot, 0.1)
  return { robot, coin, eux: robot.jeu.adversaires.mannequins.filter(({ depart }) => depart.surgit === coin.equipe) }
}
const battre = (lui: Mannequin): void => lui.recevoir({ genre: 'eclate' } as never, 1, 0, 0, 0)

describe('les coins de rue tenus', () => {
  const coins = ville.rues!.coins

  it('chacun a sa place, hors de la chaussée, et deux voisins n’ont pas la même équipe', () => {
    for (let n = 0; n < coins.length; n++) {
      const { robot, coin, eux } = venir(n, 14)
      expect(eux).toHaveLength(6)
      attendre(robot, 1)
      const { plan } = robot.jeu.rue!
      for (const { x, z, y } of eux) {
        expect(plan.ecart(x, z).bord, `coin ${n}`).toBeGreaterThan(-0.1)
        expect(robot.jeu.terrain.mur(x, z, 0.3, y + 0.5, y + 1.6), `coin ${n}`).toBeNull()
        expect(Math.hypot(x - coin.x, z - coin.z)).toBeLessThan(2)
      }
      const mat = { x: coin.x - Math.sin(coin.cap) * 2.15, z: coin.z - Math.cos(coin.cap) * 2.15 }
      expect(robot.jeu.terrain.mur(mat.x, mat.z, 0.25, 0.5, 4), `mât ${n}`).toBeNull()
      robot.jeu.rue!.coins.tous.forEach((autre) => {
        if (autre !== coin && autre.equipe === coin.equipe) expect(Math.hypot(autre.x - coin.x, autre.z - coin.z)).toBeGreaterThan(184)
      })
    }
  })

  it('ils n’y sont que quand il approche, et les passants ne s’y arrêtent pas', () => {
    const { robot, coin, eux } = venir(0, 95)
    expect(eux.every(({ absent }) => absent)).toBe(true)
    venir(0, 30, robot)
    expect(eux.some(({ absent }) => absent)).toBe(false)
    let pres = 0
    attendre(robot, 40, () => {
      for (const { x, z, etat } of robot.jeu.rue!.passants.tous) if (etat === 'marche' && Math.hypot(x - coin.x, z - coin.z) < 6) pres++
    })
    expect(pres).toBeLessThan(5)
    venir(0, 130, robot)
    expect(eux.every(({ absent }) => absent)).toBe(true)
  })

  it('tous battus : le coin est libre, sa vie remonte, et ils ne reviennent plus', () => {
    const { robot, coin, eux } = venir(1, 6)
    attendre(robot, 2)
    expect(robot.jeu.adversaires.menace.enColere).toBe(true)
    robot.jeu.vie.points = 30
    robot.jeu.relever()
    eux.forEach(battre)
    attendre(robot, 0.05)
    expect(robot.jeu.relever()).toContainEqual(expect.objectContaining({ nom: 'libéré', combien: 1, total: coins.length }))
    expect(robot.jeu.vie.points).toBe(PLEINE)
    venir(1, 150, robot)
    venir(1, 10, robot)
    expect(coin.libre).not.toBeNull()
    expect(eux.every(({ absent }) => absent)).toBe(true)
    // Même s'il repart du début.
    robot.jeu.revenir()
    expect(coin.libre).not.toBeNull()
  })

  it('les derniers s’enfuient : c’est gagné aussi. À moitié battus puis laissés là, ils se reforment', () => {
    const { robot, coin, eux } = venir(2, 6)
    attendre(robot, 2)
    eux.slice(0, 3).forEach(battre)
    attendre(robot, 0.1)
    expect(coin.libre).toBeNull()
    venir(2, 150, robot)
    venir(2, 6, robot)
    expect(eux.every(({ fini }) => !fini)).toBe(true)
    attendre(robot, 2)
    eux.slice(0, 4).forEach(battre)
    attendre(robot, 3)
    expect(coin.libre).not.toBeNull()
  })
})
