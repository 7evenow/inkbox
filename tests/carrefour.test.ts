import { describe, expect, it } from 'vitest'
import { Ambiance } from '../src/affichage/ambiance'
import { reglagesDeDepart } from '../src/reglages'
import { CENTRE, DEMI, DEPART, GOUTTIERES, IMMEUBLES } from '../src/ville/carrefour'
import { devant, facade } from '../src/ville/rue'
import { salleEssai } from '../src/ville/salle-essai'
import { pourChaquePerso, type RobotDe } from './robots'

const VILLE = salleEssai()

pourChaquePerso((Robot) => {
  function robotEn(x: number, y: number, z: number, [dx, dz]: readonly [number, number]): RobotDe {
    const robot = new Robot({ ...VILLE, mannequins: [] })
    robot.corps.placer(x, y, z, Math.atan2(dx, dz))
    robot.jeu.regarder(Math.atan2(dx, dz), 0)
    robot.jeu.diriger(dx, dz)
    return robot
  }

  describe('le carrefour', () => {
    it('on y entre en courant, tout droit depuis la terrasse', () => {
      const robot = robotEn(-26, 0, CENTRE.z, [-1, 0])
      robot.jusqua(() => robot.corps.x < CENTRE.x, 12)
      expect(robot.corps.y).toBeGreaterThanOrEqual(0)
    })

    it('aux trois autres bouts, la rue l’arrête avant le noir', () => {
      for (const [dx, dz] of [[-1, 0], [0, 1], [0, -1]] as const) {
        const robot = robotEn(CENTRE.x, 0, CENTRE.z, [dx, dz])
        robot.jouer(8)
        expect(Math.max(Math.abs(robot.corps.x - CENTRE.x), Math.abs(robot.corps.z - CENTRE.z))).toBeLessThan(DEMI + 1.2)
        expect(robot.corps.y).toBeGreaterThanOrEqual(0)
      }
    })

    it.each(GOUTTIERES)('la gouttière mène au toit : %s, côté %s', (nom, cote, u) => {
      const mur = facade(IMMEUBLES[nom], cote)
      const [x, , z] = devant(mur, u, 0, 0)
      const [lx, ly, lz] = devant(mur, u, 0.15, 4)
      const robot = robotEn(lx, ly, lz, [(x - lx) / 4, (z - lz) / 4])
      robot.jusqua(() => robot.corps.auSol && robot.corps.y >= IMMEUBLES[nom].haut - 0.01, 14)
      expect(robot.corps.y).toBeLessThan(IMMEUBLES[nom].haut + 1)
    })

    it('le retour au départ le laisse au carrefour s’il y est', () => {
      const robot = robotEn(CENTRE.x, 0, CENTRE.z, [1, 0])
      robot.jeu.revenir()
      expect([robot.corps.x, robot.corps.z]).toEqual([DEPART.x, DEPART.z])
    })
  })
})

describe('la nuit', () => {
  const passer = (ambiance: Ambiance, x: number, duree: number, reglages = reglagesDeDepart()) => {
    for (let t = 0; t < duree; t += 1 / 60) ambiance.avancer({ x, z: CENTRE.z }, reglages, 1 / 60)
    return ambiance.nuit
  }

  it('tombe doucement quand il entre, et le jour revient quand il sort', () => {
    const ambiance = new Ambiance(VILLE.nuit)
    expect(passer(ambiance, 0, 3)).toBe(0)
    const entre = passer(ambiance, CENTRE.x, 1)
    expect(entre).toBeGreaterThan(0)
    expect(entre).toBeLessThan(1)
    expect(passer(ambiance, CENTRE.x, 3)).toBe(1)
    expect(passer(ambiance, 0, 3)).toBe(0)
  })

  it('peut tomber partout, si on le demande', () => {
    const reglages = reglagesDeDepart()
    reglages.ambiance.partout = 1
    expect(passer(new Ambiance(undefined), 0, 3, reglages)).toBe(1)
  })

  it('ses lampes tiennent dans ce que la carte graphique accepte', () => {
    expect(VILLE.lampes!.length).toBeLessThanOrEqual(25)
  })
})
