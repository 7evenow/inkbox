import { expect, it } from 'vitest'
import { PAS } from '../../src/simulation/horloge'
import { CROISEMENT } from '../../src/ville/carrefour'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

it('en frappant sans réfléchir, il bat les agresseurs, et le passant le remercie', () => {
  const robot = new Robot(salleEssai())
  const { jeu } = robot
  const rue = jeu.rue!
  jeu.corps.placer(CROISEMENT.x + 7, 0.2, CROISEMENT.z + 20, 0)
  for (let i = 0; i < 40 / PAS && !rue.hasards.enCours; i++) {
    robot.pas()
    if (rue.agression.commencer(jeu, rue.passants)) rue.hasards.enCours = rue.agression
  }
  const victime = rue.agression.victime!
  jeu.corps.placer(victime.x + Math.sign(CROISEMENT.x - victime.x) * 3, 0.2, victime.z + 0.5, 0)
  let secouru = false
  for (let i = 0; i < 60 / PAS && !secouru; i++) {
    const proche = jeu.adversaires.menace.plusProche(jeu)
    if (proche?.depart.surgit) {
      const [dx, dz] = [proche.x - jeu.corps.x, proche.z - jeu.corps.z]
      jeu.diriger(dx, dz)
      jeu.regarder(Math.atan2(dx, dz), 0)
    } else jeu.diriger(0, 0)
    if (i % 20 === 0) jeu.presser('frappe')
    robot.pas()
    secouru = robot.relever().some(({ nom }) => nom === 'secouru')
  }
  expect(secouru).toBe(true)
  expect(victime.etat).toBe('remercie')
})
