import { describe, expect, it } from 'vitest'
import { chercherQuelquUn } from '../../src/persos/deuxieme/simulation/combat/bond'
import { viser } from '../../src/persos/deuxieme/simulation/tirs'
import { faceALaBande } from './face-a-face'
import type { Robot } from './robots'

/** Deux devant elle : l'un à gauche, l'autre à droite. Elle regarde droit devant. */
function entreDeux(): { robot: Robot; places: (ou: readonly (readonly [number, number])[]) => void } {
  const robot = faceALaBande([[4], [5]])
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  const { jeu, corps } = robot
  return {
    robot,
    places: (ou) => {
      ou.forEach(([x, z], i) => jeu.adversaires.mannequins[i]!.arriver(corps.x + x, corps.y, corps.z + z, Math.PI))
      jeu.regarder(0, 0)
    },
  }
}

const pour = ({ jeu }: Robot): unknown[] => [jeu.pouvoirs.combat.viser(jeu), viser(jeu).cible, chercherQuelquUn(jeu)].map((lui) => (lui ? jeu.adversaires.mannequins.indexOf(lui) : null))

describe('une seule cible pour Carré, Triangle et R1', () => {
  it('sans stick, les trois gardent celui dont elle s’occupe, même si l’autre est plus près', () => {
    const { robot, places } = entreDeux()
    places([[-1, 5], [1, 4]])
    expect(pour(robot)).toEqual([1, 1, 1])
    robot.jeu.pouvoirs.combat.cible.retenir(robot.jeu.adversaires.mannequins[0]!)
    expect(pour(robot)).toEqual([0, 0, 0])
    robot.jeu.pouvoirs.combat.cible.avancer(6.5)
    expect(pour(robot)).toEqual([1, 1, 1])
  })

  it('pousser clairement vers un autre en change pour les trois', () => {
    const { robot, places } = entreDeux()
    places([[-3, 4], [3, 4]])
    robot.jeu.pouvoirs.combat.cible.retenir(robot.jeu.adversaires.mannequins[0]!)
    expect(pour(robot)).toEqual([0, 0, 0])
    robot.jeu.ordres.force = 1
    robot.jeu.ordres.x = 0.6
    robot.jeu.ordres.z = 0.8
    expect(pour(robot)).toEqual([1, 1, 1])
  })

  it('mort, elle l’oublie', () => {
    const { robot, places } = entreDeux()
    places([[-1, 5], [1, 4]])
    const lui = robot.jeu.adversaires.mannequins[0]!
    robot.jeu.pouvoirs.combat.cible.retenir(lui)
    lui.vaincu = true
    expect(pour(robot)).toEqual([1, 1, 1])
  })

  it('Carré porte à 7 m au premier coup, et à 10 une fois le combo lancé', () => {
    const { robot, places } = entreDeux()
    places([[0, 9], [0, 30]])
    const { combat } = robot.jeu.pouvoirs
    expect(combat.viser(robot.jeu)).toBe(null)
    combat.depuisTouche = 0.3
    expect(combat.viser(robot.jeu)).toBe(robot.jeu.adversaires.mannequins[0])
    places([[0, 11], [0, 30]])
    expect(combat.viser(robot.jeu)).toBe(null)
  })

  it('les tirs retiennent en l’air celui qu’elle vient d’envoyer', () => {
    const voler = (tirs: number): number => {
      const { robot, places } = entreDeux()
      places([[0, 4], [0, 30]])
      const { jeu } = robot
      const lui = jeu.adversaires.mannequins[0]!
      lui.vie = 5
      jeu.pouvoirs.combat.cible.retenir(lui)
      lui.recevoir({ genre: 'projette', plie: true, pousse: 21, monte: 2.6 }, 0, 1, 0, 1)
      let temps = 0
      for (; lui.enLAir && temps < 5; temps += 1 / 60) {
        if (tirs > 0 && temps > (3 - tirs) * 0.4) {
          jeu.presser('pieds')
          jeu.garder('pieds', false)
          tirs--
        }
        robot.jouer(1 / 60)
      }
      return temps
    }
    const [seul, retenu] = [voler(0), voler(3)]
    expect(retenu).toBeGreaterThan(seul + 0.8)
  })

  it('R1 va sur sa cible où que la caméra regarde, même loin, même au sol', () => {
    for (const [x, z] of [[0, -6], [5, -12], [0, 1.6], [-20, 4]] as const) {
      const { robot, places } = entreDeux()
      places([[x, z], [0, 5]])
      const { jeu } = robot
      const lui = jeu.adversaires.mannequins[0]!
      jeu.pouvoirs.combat.cible.retenir(lui)
      for (const cap of [0, 1.5, Math.PI, -2]) {
        jeu.regarder(cap, 0.5)
        expect(chercherQuelquUn(jeu)).toBe(lui)
        expect(jeu.pouvoirs.vise(jeu) === lui).toBe(Math.hypot(x, z) > 2.6)
      }
    }
  })

  it('pousser franchement là où il n’y a personne la laisse s’échapper, et pousser à peu près vers lui suffit', () => {
    const { robot, places } = entreDeux()
    places([[0, 6], [0, 40]])
    const { jeu } = robot
    const lui = jeu.adversaires.mannequins[0]!
    jeu.pouvoirs.combat.cible.retenir(lui)
    const pousser = (angle: number, force: number) => {
      Object.assign(jeu.ordres, { x: Math.sin(angle), z: Math.cos(angle), force })
      return chercherQuelquUn(jeu)
    }
    expect(pousser(Math.PI, 1)).toBe(null)
    expect(pousser(Math.PI, 0.3)).toBe(lui)
    expect(pousser(0.9, 1)).toBe(lui)
    expect(pousser(1.5, 1)).toBe(null)
  })

  it('elle envoie un mannequin d’encre, la caméra regarde ailleurs, et R1 la ramène sur lui', () => {
    const { robot, places } = entreDeux()
    places([[0, 3], [0, 40]])
    const { jeu, corps } = robot
    const lui = jeu.adversaires.mannequins[0]!
    jeu.pouvoirs.combat.cible.retenir(lui)
    lui.recevoir({ genre: 'projette', plie: true, pousse: 14, monte: 6 }, 0, 1, 0, 1)
    jeu.regarder(Math.PI, 0)
    robot.jouer(0.25)
    jeu.presser('propulsion')
    robot.jouer(0.1)
    expect(jeu.mouvement).toBe('bond')
    robot.jouer(0.4)
    expect(Math.hypot(lui.x - corps.x, lui.z - corps.z)).toBeLessThan(2)
    expect(lui.debout).toBe(true)
  })

  it('R1 part aussi vers lui entre deux tirs', () => {
    const { robot, places } = entreDeux()
    places([[0, 7], [0, 40]])
    const { jeu } = robot
    jeu.adversaires.mannequins[0]!.vie = 50
    jeu.presser('pieds')
    jeu.garder('pieds', false)
    robot.jouer(0.35)
    jeu.regarder(Math.PI, 0)
    jeu.presser('propulsion')
    robot.jouer(0.1)
    expect(jeu.mouvement).toBe('bond')
  })
})
