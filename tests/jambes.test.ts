import { describe, expect, it } from 'vitest'
import { Robot } from './robots'

/** Il court, puis tombe de cette hauteur, jusqu'au sol. */
function tomber(hauteur: number, avantLeSol: (robot: Robot) => void = () => {}): Robot {
  const robot = new Robot()
  robot.jeu.diriger(0, 1)
  robot.jouer(1.5)
  robot.corps.y = hauteur
  robot.corps.quitterLeSol()
  robot.pas()
  robot.relever()
  robot.jusqua(() => {
    avantLeSol(robot)
    return robot.corps.auSol
  })
  return robot.jouer(0.02)
}
const mouvement = (robot: Robot) => robot.jeu.mouvement

describe('tomber de trop haut', () => {
  it('casse ses jambes, et le ralentit le temps qu’elles se refassent', () => {
    const robot = tomber(12)
    expect(mouvement(robot)).toBe('jambes brisées')
    expect(robot.relever().map(({ nom }) => nom)).toContain('jambes brisées')
    robot.jouer(0.4)
    expect(robot.corps.vitesse).toBeCloseTo(robot.jeu.pouvoirs.reglages.chute.allure, 1)
    robot.jouer(0.55)
    expect(mouvement(robot)).toBe('course')
    robot.jouer(1)
    expect(robot.corps.vitesse).toBeGreaterThan(robot.reglages.course.croisiere * 0.95)
  })

  it('ne casse rien plus bas : il roule', () => {
    expect(mouvement(tomber(7.5))).toBe('roulade')
  })

  it('un saut demandé pendant ce temps attend la fin', () => {
    const robot = tomber(12)
    robot.jeu.presser('saut')
    robot.jouer(0.5)
    expect(mouvement(robot)).toBe('jambes brisées')
    robot.jusqua(() => mouvement(robot) === 'saut', 0.6)
  })

  it('un second saut avant le sol le sauve', () => {
    let fait = false
    const robot = tomber(12, ({ corps, jeu }) => {
      if (fait || corps.y > 5) return
      fait = true
      jeu.ordres.sautGarde = false
      jeu.presser('saut')
    })
    expect(fait).toBe(true)
    expect(mouvement(robot)).not.toBe('jambes brisées')
  })

  it('un dash l’en sort tout de suite', () => {
    const robot = tomber(12)
    robot.jeu.presser('dash')
    robot.jouer(0.02)
    expect(mouvement(robot)).toBe('dash')
  })

  it('en encre, il ne risque rien', () => {
    const robot = tomber(12, ({ jeu }) => (jeu.pouvoirs.gardes.encre = true))
    expect(mouvement(robot)).not.toBe('jambes brisées')
  })

  it('à l’arrêt aussi, et il reste où il est', () => {
    const robot = tomber(12, ({ jeu }) => jeu.diriger(0, 0))
    expect(mouvement(robot)).toBe('jambes brisées')
    robot.jouer(0.95)
    expect(mouvement(robot)).toBe('course')
    expect(robot.corps.vitesse).toBe(0)
  })
})
