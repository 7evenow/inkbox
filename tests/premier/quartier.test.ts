import { describe, expect, it } from 'vitest'
import { GROUPES } from '../../src/ville/quartier'
import { salleEssai } from '../../src/ville/salle-essai'
import { taper } from './combattre'
import { Robot } from './robots'

describe('le quartier des combats', () => {
  it('le dernier coup de grâce est celui du groupe, même s’il en reste ailleurs', () => {
    const { x, y, z } = GROUPES[0]!
    const robot = new Robot(salleEssai())
    robot.corps.placer(x, y, z - 2, 0)
    robot.reglages.adversaires.parade = robot.reglages.adversaires.attaque = 0
    const vus: boolean[] = []
    const relever = robot.relever.bind(robot)
    robot.relever = () => {
      const evenements = relever()
      for (const vu of evenements) if (vu.nom === 'coup de grâce') vus.push(vu.dernier)
      return evenements
    }
    taper(robot, 5)
    robot.jouer(1)
    robot.relever()
    expect(vus).toEqual([true])
  })
})
