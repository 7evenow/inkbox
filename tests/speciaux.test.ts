import { describe, expect, it } from 'vitest'
import type { Arme } from '../src/simulation/combat/formes'
import type { Element } from '../src/ville/elements'
import { armer, aTerre, calme, face, noms, seul } from './combattre'
import type { Robot } from './robots'

const GROUPE = [[3], [4.5, 1.8], [4.5, -1.8], [6.5, 0.6]] as const

/** Garde tenue, il presse la touche. Rend les coups donnés jusqu'à ce qu'il ait fini, et le temps passé. */
function special(robot: Robot, attaque: 'rapide' | 'arme' = 'rapide'): { coups: string[]; temps: number } {
  const { jeu } = robot
  jeu.relever()
  jeu.ordres.contreGarde = true
  jeu.demanderFrappe(attaque)
  const coups: string[] = []
  robot.jusqua(() => jeu.combat.frappe.touche === false, 0.5)
  const temps = robot.jusqua(() => {
    for (const vu of jeu.relever()) if (vu.nom === 'coup') coups.push(vu.coup)
    return jeu.combat.traversee === null
  }, 4)
  jeu.ordres.contreGarde = false
  return { coups, temps }
}

describe('les coups spéciaux', () => {
  it('aux poings, il passe de l’un à l’autre, un coup différent à chaque fois, et tous s’envolent ensemble', () => {
    const robot = calme([...GROUPE])
    const { jeu } = robot
    jeu.ordres.contreGarde = true
    jeu.demanderFrappe()
    const envols = new Map<number, number>()
    const coups = new Set<string>()
    robot.jouer(1.6, (temps) => {
      if (jeu.mouvement === 'coup') coups.add(jeu.combat.frappe.coup.nom)
      jeu.combat.mannequins.forEach(({ etat }, n) => void (etat === 'projeté' && !envols.has(n) && envols.set(n, temps)))
    })
    expect([...coups]).toEqual(['Trait poing', 'Trait coude', 'Trait pied', 'Trait final'])
    expect(envols.size).toBe(4)
    expect(new Set(envols.values()).size).toBe(1)
    robot.jouer(5)
    expect(aTerre(robot)).toEqual([])
  })

  it('contre un seul, il repasse sur lui, trois fois', () => {
    const robot = calme([[4]])
    const { coups, temps } = special(robot)
    expect(coups).toHaveLength(3)
    expect(temps).toBeLessThan(1.6)
    expect(aTerre(robot)).toEqual([0])
  })

  it('à la lame, un seul trait coupe tous ceux de la ligne, et il ressort derrière eux', () => {
    const robot = armer(calme([[3], [5, 0.8], [7, -0.8], [5, 5]]), 'lame')
    const { coups } = special(robot, 'arme')
    expect(coups).toEqual(['Lame trait'])
    expect(robot.corps.z).toBeGreaterThan(8)
    expect(aTerre(robot)).toEqual([0, 1, 2])
  })

  it('aux tentacules, il se lance de l’un à l’autre', () => {
    const robot = armer(calme([...GROUPE]), 'tentacules')
    const { coups } = special(robot, 'arme')
    expect(coups).toEqual(['Elan droit', 'Elan gauche', 'Elan droit', 'Elan final'])
    expect(robot.corps.auSol).toBe(true)
    expect(aTerre(robot)).toEqual([0, 1, 2, 3])
  })

  it('coûte toute son encre. Sans encre, ou sans personne, c’est un coup ordinaire', () => {
    const robot = calme([[3]])
    special(robot)
    robot.jeu.encre.gouttes = 1
    robot.jouer(4)
    robot.jeu.encre.gouttes = 1
    expect(special(robot).coups[0]).not.toMatch(/^Trait/)
    expect(noms(robot)).toBeDefined()
    const vide = calme([])
    const { gouttes } = vide.jeu.encre
    expect(special(vide).coups[0]).not.toMatch(/^Trait/)
    expect(vide.jeu.encre.gouttes).toBe(gouttes)
  })

  it('part aussi quand la touche de la garde arrive juste après l’autre', () => {
    const robot = calme([...GROUPE])
    robot.jeu.demanderFrappe()
    robot.jouer(0.04)
    robot.jeu.ordres.contreGarde = true
    robot.jeu.demanderContre()
    robot.jouer(0.05)
    expect(robot.jeu.combat.frappe.coup.nom).toBe('Trait poing')
  })

  it('ne traverse pas un mur, et ne quitte pas le toit', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 8, largeur: 20, hauteur: 6, profondeur: 1, matiere: 'mur' }
    for (const arme of ['lame', 'tentacules'] as const satisfies readonly Arme[]) {
      const robot = armer(calme([[3], [6.5]], mur), arme)
      special(robot, 'arme')
      expect(robot.corps.z).toBeLessThan(7.5)
    }
  })

  it('rien ne le touche pendant ce temps', () => {
    const robot = face([...GROUPE])
    robot.reglages.combat.attaque = 0.1
    const vus: string[] = []
    robot.jeu.ordres.contreGarde = true
    robot.jeu.demanderFrappe()
    robot.jouer(1, () => vus.push(robot.jeu.mouvement))
    expect(vus).not.toContain('encaisser')
    expect(seul(robot)).toBeDefined()
  })
})
