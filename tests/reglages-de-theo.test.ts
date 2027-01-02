/** Les réglages de départ du jeu : ceux que Théo a choisis en jouant, le 1er janvier 2027. */
import { expect, it } from 'vitest'
import { reglagesDeDepart } from '../src/reglages'
import { pourChaquePerso, type RobotDe } from './robots'

it('sont ceux de Théo', () => {
  const { course, saut, perso } = reglagesDeDepart()
  expect(course).toMatchObject({ croisiere: 6, lancee: 9.9, dureeElan: 0.5, freinage: 20, demiTour: 25 })
  expect(saut).toMatchObject({ impulsion: 5, enLAir: 0 })
  expect(perso.fondu).toBe(0.25)
})

pourChaquePerso((Robot) => {
  const neuf = (): RobotDe => {
    const robot = new Robot()
    for (const [groupe, valeurs] of Object.entries(reglagesDeDepart())) Object.assign((robot.reglages as unknown as Record<string, object>)[groupe]!, valeurs)
    return robot
  }

  it('il court, se lance, fait demi-tour et s’arrête', () => {
    const robot = neuf()
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    expect(robot.corps.vitesse).toBeCloseTo(9.9)
    robot.jeu.diriger(0, -1)
    robot.jouer(1.5)
    expect(robot.corps.vz).toBeLessThan(-5.9)
    robot.jeu.diriger(0, 0)
    expect(robot.jusqua(() => robot.corps.vitesse === 0)).toBeLessThan(0.6)
  })

  it('son saut en courant est bas et court, sans second saut', () => {
    const robot = neuf()
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    const { hauteur } = robot.sauter(0.5)
    expect(hauteur).toBeGreaterThan(0.45)
    expect(hauteur).toBeLessThan(0.75)
  })
})
