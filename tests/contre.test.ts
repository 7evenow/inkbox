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
    robot.jeu.demanderContre()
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
    robot.jeu.demanderContre()
    expect(robot.jusqua(() => noms(robot).includes('contre'), 1)).toBeCloseTo(0.3, 1)
  })

  it.each(['lame', 'tentacules'] as Arme[])('avec son arme, %s : il finit avec elle', (arme) => {
    const robot = face([[2]])
    robot.jeu.combat.formes.arme = arme
    taper(robot, 1, 'arme')
    robot.jusqua(() => robot.jeu.combat.menace.reste <= 0.2, 8)
    robot.jeu.relever()
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.combat.contre.forme).toBe(arme)
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
    expect(robot.jeu.combat.style).toBe(arme)
    robot.jusqua(() => noms(robot).includes('touché'), 2)
  })

  it('trop tôt, le signe encore blanc : le geste part dans le vide', () => {
    const robot = face([[2]])
    attendre(robot, 0.6)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    expect(robot.jeu.combat.contre.lui).toBe(null)
    expect(robot.jeu.intouchable).toBe(false)
    robot.jusqua(() => robot.jeu.mouvement !== 'contre', 0.4)
    expect(noms(robot)).not.toContain('contre')
  })

  it('en plein enchaînement sur un autre, il contre celui qui attaque', () => {
    const robot = face([[1.8], [-2.2]])
    let attaquant = null
    robot.jusqua(() => {
      if (robot.jeu.mouvement !== 'coup') robot.jeu.demanderFrappe()
      const { menace, frappe } = robot.jeu.combat
      attaquant = menace.attaquant
      return attaquant !== null && menace.reste < 0.3 && robot.jeu.mouvement === 'coup' && frappe.cible !== attaquant
    }, 20)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    expect(robot.jeu.combat.contre.lui).toBe(attaquant)
  })

  it('de trop loin, il va au-devant du coup, et à peine en l’air, il redescend le dévier', () => {
    for (const [recul, haut] of [[4, 0], [0, 0.7]] as const) {
      const robot = face([[2]])
      attendre(robot, 0.3)
      const { x, z } = seul(robot)
      robot.corps.placer(x, haut, z - 2 - recul, 0)
      if (haut > 0) robot.corps.quitterLeSol()
      robot.jeu.demanderContre()
      robot.jusqua(() => noms(robot).includes('contre'), 0.5)
      expect(Math.hypot(seul(robot).x - robot.corps.x, seul(robot).z - robot.corps.z)).toBeLessThan(3)
    }
  })

  it.each(['rapide', 'arme'] as const)('frapper dans le jaune, %s, ne contre jamais', (attaque) => {
    const robot = face([[2]])
    attendre(robot, 0.2)
    robot.jeu.demanderFrappe(attaque)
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
      robot.jeu.demanderContre()
      if (robot.jeu.combat.menace.attaquant === null) robot.jeu.demanderFrappe()
    })
    const vus = noms(robot)
    expect(vus).toContain('menace')
    expect(vus).not.toContain('contre')
  })

  it('réglé à zéro, il n’y a pas de contre', () => {
    const robot = face([[2], [-2]])
    attendre(robot, 0.2)
    robot.reglages.combat.contre = 0
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).not.toBe('contre')
  })

  it('sans personne qui attaque, le geste part dans le vide, et un coup peut le couper', () => {
    const robot = calme([[2]])
    robot.jouer(1)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    robot.jeu.demanderFrappe()
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 0.4)
  })
})
