import { expect, it } from 'vitest'
import { PAS } from '../../src/simulation/horloge'
import { enX, enZ } from '../../src/ville/grand-quartier/plan'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

it.each([[-85, 20], [-170, -90], [-300, 40], [-140, 120]])('en %s, %s, il rattrape le voleur, le met KO, et rapporte le sac', (u, v) => {
  const robot = new Robot(salleEssai())
  const { jeu } = robot
  const { hasards, vol, passants } = jeu.rue!
  jeu.corps.placer(enX(u), 0.2, enZ(v), 0)
  for (let i = 0; i < 40 / PAS && !hasards.enCours; i++) {
    robot.pas()
    hasards.oublier()
    if (i > 1 / PAS && vol.commencer(jeu, passants)) hasards.enCours = vol
  }
  expect(vol.victime).not.toBeNull()
  const voleur = jeu.adversaires.mannequins[vol.sac.numero]!
  let temps = 0
  for (; temps < 60 && vol.avec !== 'victime'; temps += PAS) {
    const but = vol.repere!
    const [dx, dz] = [but.x - jeu.corps.x, but.z - jeu.corps.z]
    const loin = Math.hypot(dx, dz)
    jeu.diriger(dx, dz)
    jeu.regarder(Math.atan2(dx, dz), 0)
    jeu.garder('encre', loin > 6)
    if (vol.avec === 'voleur' && loin < 3.5 && Math.round(temps / PAS) % 20 === 0) jeu.presser('frappe')
    robot.pas()
  }
  expect(voleur.fini).toBe(true)
  expect(vol.avec).toBe('victime')
})
