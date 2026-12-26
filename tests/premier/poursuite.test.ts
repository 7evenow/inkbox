import { expect, it } from 'vitest'
import { PAS } from '../../src/simulation/horloge'
import { enX, enZ } from '../../src/ville/grand-quartier/plan'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

it('en course d’encre, il rattrape la voiture volée, saute dessus, et la fait piler', () => {
  const robot = new Robot(salleEssai())
  const { jeu } = robot
  const { hasards, poursuite } = jeu.rue!
  jeu.corps.placer(enX(-85), 0.2, enZ(20), 0)
  for (let i = 0; i < 30 / PAS && !hasards.enCours; i++) {
    robot.pas()
    hasards.oublier()
    if (i > 3 / PAS && poursuite.commencer(jeu)) hasards.enCours = poursuite
  }
  const voiture = poursuite.voiture!
  // Il arrive derrière elle, en courant.
  jeu.corps.placer(voiture.x - Math.sin(voiture.cap) * 14, 0.1, voiture.z - Math.cos(voiture.cap) * 14, voiture.cap)
  let temps = 0
  for (; temps < 45 && !poursuite.sortis; temps += PAS) {
    const { corps } = jeu
    const [dx, dz] = [voiture.x - corps.x, voiture.z - corps.z]
    const loin = Math.hypot(dx, dz)
    const dessus = corps.y > 0.6 && loin < 2.6
    jeu.diriger(dessus && loin < 1.2 ? 0 : dx + Math.sin(voiture.cap) * loin * 0.4, dessus && loin < 1.2 ? 0 : dz + Math.cos(voiture.cap) * loin * 0.4)
    jeu.garder('encre', loin > 7)
    if (corps.auSol && !dessus && loin < 6) jeu.presser('saut')
    robot.pas()
  }
  expect(poursuite.sortis).toBe(true)
})
