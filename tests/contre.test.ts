import { describe, expect, it } from 'vitest'
import type { Arme } from '../src/simulation/combat/formes'
import { calme, face, noms, seul, taper } from './combattre'
import type { Robot } from './robots'

/** Il le provoque d'un coup, puis attend sans frapper que le sien soit à ce temps d'arriver. */
function attendre(robot: Robot, reste: number): void {
  taper(robot, 1)
  robot.jusqua(() => robot.jeu.combat.menace.reste <= reste, 8)
  robot.jeu.relever()
}

describe('le contre', () => {
  it.each([0.31, 0.2, 0.05])('pile dans le jaune, à %s s du coup : il le dévie, et le finit dans le même geste', (reste) => {
    const robot = face([[2]])
    attendre(robot, reste)
    robot.jeu.demanderFrappe()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    robot.jusqua(() => seul(robot).etat === 'ouvert', 0.4)
    robot.jusqua(() => seul(robot).fini, 1)
    const vus = noms(robot)
    expect(vus).toContain('contre')
    expect(vus).toContain('coup de grâce')
    expect(robot.jeu.combat.menace.attaquant).toBe(null)
  })

  it('le geste arrive en même temps que le coup', () => {
    const robot = face([[2]])
    attendre(robot, 0.3)
    robot.jeu.demanderFrappe()
    expect(robot.jusqua(() => noms(robot).includes('contre'), 1)).toBeCloseTo(0.3, 1)
  })

  it.each(['lame', 'tentacules'] as Arme[])('avec son arme, %s : il finit avec elle', (arme) => {
    const robot = face([[2]])
    robot.jeu.combat.formes.arme = arme
    attendre(robot, 0.2)
    robot.jeu.demanderFrappe('arme')
    robot.pas()
    expect(robot.jeu.combat.contre.forme).toBe(arme)
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
    expect(robot.jeu.combat.style).toBe(arme)
    robot.jusqua(() => noms(robot).includes('touché'), 2)
  })

  it('trop tôt, le signe encore blanc : c’est un coup comme un autre', () => {
    const robot = face([[2]])
    attendre(robot, 0.5)
    robot.jeu.demanderFrappe()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
  })

  it.each([0.08, 0.15, 0.25, 0.4])('marteler la touche toutes les %s s ne contre jamais', (rythme) => {
    const robot = face([[2], [-2], [0, 2.5]])
    let depuis = 0
    robot.jouer(20, () => {
      depuis += 1 / 120
      if (depuis < rythme) return
      depuis = 0
      robot.jeu.demanderFrappe()
    })
    const vus = noms(robot)
    expect(vus).toContain('menace')
    expect(vus).not.toContain('contre')
  })

  it('réglé à zéro, il n’y a pas de contre', () => {
    const robot = face([[2], [-2]])
    attendre(robot, 0.2)
    robot.reglages.combat.contre = 0
    robot.jeu.demanderFrappe()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
  })

  it('sans personne qui attaque, rien à contrer', () => {
    const robot = calme([[2]])
    robot.jouer(1)
    robot.jeu.demanderFrappe()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
  })
})
