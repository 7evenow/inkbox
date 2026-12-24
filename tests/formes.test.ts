import { describe, expect, it } from 'vitest'
import type { Forme } from '../src/simulation/combat/formes'
import { calme, face, noms, seul, soulever, taper } from './combattre'
import type { Robot } from './robots'

/** Il prend cette forme, et on oublie ce qui est arrivé avant. */
function devenir(robot: Robot, forme: Forme): Robot {
  const { jeu } = robot
  while (jeu.combat.formes.actuelle !== forme) jeu.demanderForme()
  jeu.relever()
  return robot
}

const forme = ({ jeu }: Robot): Forme => jeu.combat.formes.actuelle
/** Ceux qui ne sont plus debout, par leur numéro. */
const aTerre = ({ jeu }: Robot): number[] => jeu.combat.mannequins.flatMap(({ surSesPieds }, n) => (surSesPieds ? [] : [n]))

describe('changer de forme', () => {
  it('chaque appui passe à la suivante, et seule la première se paie', () => {
    const robot = face([])
    const { jeu } = robot
    const pleines = jeu.encre.gouttes
    const vues = [0, 1, 2].map(() => {
      jeu.demanderForme()
      return [forme(robot), pleines - jeu.encre.gouttes]
    })
    const { cout } = jeu.reglages.formes
    expect(vues).toEqual([['lame', cout], ['tentacules', cout], ['normale', cout]])
  })

  it('sans encre, il reste lui-même', () => {
    const robot = face([])
    robot.jeu.encre.depenser(robot.jeu.encre.gouttes)
    robot.jeu.demanderForme()
    expect(forme(robot)).toBe('normale')
    expect(noms(robot)).toContain('à sec')
  })

  it('elle s’use, puis il redevient lui-même', () => {
    const robot = devenir(face([]), 'lame')
    const { duree } = robot.reglages.formes
    expect(robot.jusqua(() => forme(robot) === 'normale', duree + 1)).toBeCloseTo(duree, 1)
    expect(noms(robot)).toContain('forme')
  })

  it('un coup qui touche la nourrit, un coup dans le vide non', () => {
    const [touche, vide] = [calme([[2]]), calme([])].map((robot) => {
      devenir(robot, 'lame').jouer(8)
      const avant = robot.jeu.combat.formes.part(robot.jeu)
      robot.jeu.demanderFrappe()
      robot.jouer(0.5)
      return robot.jeu.combat.formes.part(robot.jeu) - avant
    })
    expect(touche).toBeGreaterThan(0)
    expect(vide).toBeLessThan(0)
  })

  it('à sec en plein coup, il finit son coup avant de redevenir lui-même', () => {
    const robot = devenir(calme([]), 'lame')
    robot.jouer(robot.reglages.formes.duree - 0.1)
    robot.jeu.demanderFrappe()
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 0.1)
    robot.jouer(0.2)
    expect([robot.jeu.mouvement, forme(robot)]).toEqual(['coup', 'lame'])
    robot.jusqua(() => forme(robot) === 'normale', 1)
    expect(robot.jeu.mouvement).toBe('course')
  })
})

describe('la lame', () => {
  it('taille, revers, puis il l’abat sur lui', () => {
    const robot = devenir(calme([[2.5]]), 'lame')
    const { coups, touches } = taper(robot, 3)
    expect(coups).toEqual(['Lame taille', 'Lame revers', 'Lame fendoir'])
    expect(touches).toEqual(coups)
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 2)).toBeLessThan(0.1)
  })

  it('fauche tous ceux qui sont devant lui, pas celui de derrière', () => {
    const robot = devenir(calme([[2], [2.2, 1], [-2.5]]), 'lame')
    const places = robot.jeu.combat.mannequins.map(({ z }) => z)
    taper(robot, 1)
    robot.jouer(0.2)
    expect(robot.jeu.combat.mannequins.map(({ z }, n) => Math.abs(z - places[n]!) > 0.1)).toEqual([true, true, false])
  })

  it('entouré, il les envoie tous au loin d’un revers', () => {
    const robot = devenir(calme([[2], [2, 1.2], [2, -1.2]]), 'lame')
    expect(taper(robot, 3).coups.at(-1)).toBe('Lame revers')
    robot.jouer(0.1)
    expect(aTerre(robot)).toHaveLength(3)
  })
})

describe('les tentacules', () => {
  it('piquent celui qui est loin sans que le perso ne bouge', () => {
    const robot = devenir(calme([[6]]), 'tentacules')
    expect(taper(robot, 1)).toEqual({ coups: ['Pique'], touches: ['Pique'] })
    expect(Math.abs(robot.corps.z)).toBeLessThan(0.3)
  })

  it('de près, ils fouettent d’abord, et touchent tous ceux qui sont à portée', () => {
    const robot = devenir(calme([[3], [3, 1.5]]), 'tentacules')
    expect(taper(robot, 1).touches).toEqual(['Fouette'])
    expect(noms(robot)).not.toContain('mannequin écrasé')
    robot.jouer(0.2)
    expect(robot.jeu.combat.mannequins.every(({ z }) => z > 3.1)).toBe(true)
  })

  it('pour finir, ils l’attrapent, le montent plus haut que lui et l’écrasent', () => {
    const robot = devenir(calme([[3]]), 'tentacules')
    taper(robot, 2)
    robot.jeu.demanderFrappe()
    robot.jusqua(() => robot.jeu.mouvement === 'écrasement', 1)
    let haut = 0
    robot.jusqua(() => {
      haut = Math.max(haut, seul(robot).y)
      return seul(robot).etat === 'écrasé'
    }, 2)
    expect(haut).toBeGreaterThan(1.8)
    expect(seul(robot).y).toBeCloseTo(0, 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 2)
  })

  it('l’onde emporte celui qui était à côté', () => {
    const robot = devenir(calme([[3], [5.4]]), 'tentacules')
    robot.jusqua(() => {
      if (robot.jeu.combat.demande <= 0) robot.jeu.demanderFrappe()
      return robot.jeu.mouvement === 'écrasement'
    }, 6)
    robot.jusqua(() => robot.jeu.combat.prise === null, 2)
    expect(aTerre(robot)).toEqual([0, 1])
  })
})

describe('dans une forme', () => {
  it.each(['lame', 'tentacules'] as const)('%s : le coup gardé soulève toujours, et la suite se joue en l’air', (nom) => {
    const robot = devenir(calme([[2]]), nom)
    soulever(robot)
    expect(seul(robot).enLAir).toBe(true)
    expect(taper(robot, 2).touches).toEqual(['Air direct', 'Air pied'])
  })

  it.each(['lame', 'tentacules'] as const)('%s : couvert, l’autre arrête le coup', (nom) => {
    const robot = calme([[2]])
    taper(robot, 1)
    robot.jouer(1)
    devenir(robot, nom)
    robot.reglages.combat.parade = 100
    expect(taper(robot, 2).touches).toEqual([])
    expect(seul(robot).etat).toBe('couvert')
  })
})
