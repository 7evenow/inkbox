import { describe, expect, it } from 'vitest'
import { chercherUnBord } from '../../src/persos/premier/simulation/pouvoirs/bord'
import { CHEMINEE, DERNIER, PREMIER } from '../../src/ville/cheminee'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

type Point = readonly [x: number, y: number, z: number]
const X = -58
const ETAPES: readonly Point[] = [
  [X + 6, PREMIER.haut, 44],
  [CHEMINEE.x, CHEMINEE.haut, CHEMINEE.a],
  [X, DERNIER.haut, DERNIER.a],
  [-31, 2.5, -21.5],
]

/** Va vers un point en le regardant, et lance le fouet dès qu'un bord à cette hauteur est visé. Rend le temps passé. */
function rejoindre(robot: Robot, [x, y, z]: Point, rebond: boolean): number {
  const { corps, jeu } = robot
  let parti = false
  return robot.jusqua(() => {
    const [ex, ez] = [x - corps.x, z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (!parti) {
      jeu.diriger(ex / loin, ez / loin)
      jeu.regarder(Math.atan2(ex, ez), Math.atan2(y - corps.y - 1.4, loin))
      if (jeu.pouvoirs.fouetPret && Math.abs((chercherUnBord(jeu)?.y ?? 99) - y) < 0.1) {
        jeu.presser('fouet')
        robot.pas()
        parti = jeu.mouvement === 'fouet'
      }
      return false
    }
    if (jeu.mouvement === 'fouet') return false
    if (jeu.mouvement === 'catapulte') {
      if (rebond && jeu.pouvoirs.fouet.reste < 0.08) jeu.presser('saut')
      return false
    }
    return rebond ? jeu.mouvement === 'fusée' : corps.auSol
  }, 6)
}

describe('la cheminée du fouet', () => {
  it('se traverse d’une traite en se propulsant de chaque bord, et ramène à la terrasse', () => {
    const robot = new Robot(salleEssai())
    robot.corps.placer(-22, 0, 44, -Math.PI / 2)
    let duree = 0
    ETAPES.forEach((etape, i) => {
      duree += rejoindre(robot, etape, i < 2)
      expect(robot.corps.y).toBeGreaterThan(etape[1] - 0.6)
    })
    expect(robot.corps.x).toBeGreaterThan(-34)
    expect(duree).toBeLessThan(12)
  })

  it('n’abandonne personne : sans se propulser, on arrive debout, et le dernier toit reste trop loin', () => {
    const robot = new Robot(salleEssai())
    robot.corps.placer(-22, 0, 44, -Math.PI / 2)
    rejoindre(robot, ETAPES[0]!, false)
    expect(robot.corps.y).toBe(PREMIER.haut)
    robot.corps.placer(CHEMINEE.x, CHEMINEE.haut, CHEMINEE.de + 0.6, Math.PI)
    robot.jeu.regarder(Math.PI, 0.1)
    expect(chercherUnBord(robot.jeu)?.z ?? 99).not.toBeCloseTo(DERNIER.a, 0)
  })
})
