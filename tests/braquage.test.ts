import { describe, expect, it } from 'vitest'
import type { Mannequin } from '../src/simulation/adversaires/mannequin'
import { PAS } from '../src/simulation/horloge'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import type { Rue } from '../src/simulation/rue/rue'
import { enX, enZ, RESEAU } from '../src/ville/grand-quartier/plan'
import { Plan } from '../src/ville/reseau'
import { salleEssai } from '../src/ville/salle-essai'
import { RobotDe } from './robots'

const ville = salleEssai()

/** Quelqu'un qui sait se battre, sans rien d'autre. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}

const attendre = (robot: RobotDe, duree: number): void => {
  for (let i = 0; i < duree / PAS; i++) robot.pas()
}

/** Un braquage vient de commencer, pas loin de lui. */
function eclater(): { robot: RobotDe; rue: Rue; eux: Mannequin[] } {
  const robot = new RobotDe(new Costaud(), ville)
  const { jeu } = robot
  const rue = jeu.rue!
  jeu.corps.placer(enX(-85), 0.2, enZ(20), 0)
  attendre(robot, 0.5)
  jeu.relever()
  expect(rue.braquage.commencer(jeu, rue.passants)).toBe(true)
  rue.hasards.enCours = rue.braquage
  return { robot, rue, eux: jeu.adversaires.mannequins.filter(({ depart }) => depart.surgit === 'braquage') }
}

/** Il arrive devant la vitrine. */
function arriver({ robot, rue }: ReturnType<typeof eclater>): void {
  const { x, z, cap } = rue.braquage.boutique!
  robot.jeu.corps.placer(x + Math.sin(cap) * 5, 0.2, z + Math.cos(cap) * 5, 0)
  attendre(robot, 0.2)
}
const battre = (lui: Mannequin): void => lui.recevoir({ genre: 'eclate' } as never, 1, 0, 0, 0)
const passe = (robot: RobotDe, attendu: string): boolean => robot.jeu.relever().some(({ nom }) => nom === attendu)

describe('un braquage', () => {
  it('peut arriver partout dans le quartier, sur un trottoir', () => {
    const plan = new Plan(RESEAU)
    const { commerces } = ville.rues!
    expect(commerces.length).toBeGreaterThan(30)
    for (const { x, z, cap } of commerces) {
      const { bord, trottoir } = plan.ecart(x + Math.sin(cap) * 2, z + Math.cos(cap) * 2)
      expect(bord).toBeGreaterThan(0.3)
      expect(bord).toBeLessThan(trottoir + 1.5)
    }
  })

  it('n’arrive pas devant quelqu’un qui ne sait pas se battre', () => {
    const robot = new RobotDe(new Pouvoirs(), ville)
    robot.jeu.corps.placer(enX(-85), 0.2, enZ(20), 0)
    attendre(robot, 0.5)
    expect(robot.jeu.rue!.braquage.commencer(robot.jeu, robot.jeu.rue!.passants)).toBe(false)
  })

  it('deux vident la vitrine, deux font le guet, le commerçant appelle, et l’alarme sonne', () => {
    const { robot, rue, eux } = eclater()
    expect(passe(robot, 'vitrine')).toBe(true)
    attendre(robot, 3)
    expect(passe(robot, 'alarme')).toBe(true)
    expect(eux.map(({ humeur }) => humeur)).toEqual(['vide', 'vide', 'traine', 'traine'])
    expect(rue.braquage.commercant.etat).toBe('appelle')
    expect(rue.braquage.repere).toBe(rue.braquage.commercant)
  })

  it('il arrive : ils se retournent contre lui. Tous battus, le commerçant remercie, et l’alarme s’arrête', () => {
    const scene = eclater()
    const { robot, rue: { braquage, hasards }, eux } = scene
    arriver(scene)
    expect(braquage.engagee).toBe(true)
    expect(robot.jeu.adversaires.menace.enColere).toBe(true)
    robot.jeu.relever()
    eux.forEach(battre)
    attendre(robot, 0.1)
    expect(passe(robot, 'secouru')).toBe(true)
    expect(braquage.butin).toBe('sauvé')
    expect(braquage.commercant.etat).toBe('remercie')
    expect(hasards.enCours).toBeNull()
    attendre(robot, 5)
    expect(braquage.alarme).toBe(false)
    // La vitrine reste cassée tant qu'il est là.
    expect(braquage.boutique).not.toBeNull()
  })

  it('celui qui porte le sac est battu : les autres peuvent bien s’enfuir, le butin est sauvé', () => {
    const scene = eclater()
    const { robot, rue: { braquage }, eux } = scene
    arriver(scene)
    eux.slice(0, 3).forEach(battre)
    attendre(robot, 0.3)
    expect(eux[3]!.fuit).toBe(true)
    expect(braquage.butin).toBe('sauvé')
  })

  it('s’il s’enfuit avec le sac, il faut le rattraper : semé, tout est perdu ; battu, tout est sauvé', () => {
    for (const rattrape of [true, false]) {
      const scene = eclater()
      const { robot, rue: { braquage, hasards }, eux } = scene
      arriver(scene)
      eux.slice(1).forEach(battre)
      attendre(robot, 2)
      expect(eux[0]!.fuit).toBe(true)
      expect(braquage.butin).toBe('en danger')
      expect(braquage.repere).toBe(eux[0])
      if (rattrape) battre(eux[0]!)
      attendre(robot, rattrape ? 0.1 : 25)
      expect(braquage.butin === 'sauvé').toBe(rattrape)
      expect(hasards.enCours).not.toBe(braquage)
    }
  })

  it('s’il ne vient pas, ils filent avec le sac plein ; et s’il recommence, tout s’efface', () => {
    const { robot, rue: { braquage }, eux } = eclater()
    attendre(robot, 43)
    expect(eux.every(({ fuit, fini }) => fuit || fini)).toBe(true)
    attendre(robot, 25)
    expect(braquage.butin).not.toBe('en danger')
    const suite = eclater()
    suite.robot.jeu.revenir()
    expect(suite.rue.braquage.boutique).toBeNull()
    expect(suite.eux.every(({ absent }) => absent)).toBe(true)
  })
})
