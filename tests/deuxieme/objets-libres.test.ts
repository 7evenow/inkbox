import { describe, expect, it } from 'vitest'
import { BOULE, CAISSES, COLONNES, MURET, PANTIN, VITRINE, VOITURE } from '../../src/ville/objets-libres'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

const { rues: _, metro: __, ...VILLE } = salleEssai()
const { objets } = VILLE.libre!

/** Il se place là, tourné vers l'exemple, et frappe quatre fois. Renvoie combien d'objets autour ont bougé d'au moins autant, en mètres. */
async function frapper(touche: string, [x, y, z, cap]: readonly [number, number, number, number], ou: { x: number; z: number }, rayon: number, assez: number): Promise<number> {
  const robot = new Robot({ ...VILLE, mannequins: [] })
  const { jeu, corps } = robot
  const physique = jeu.physique!
  corps.placer(x, y, z, (cap * Math.PI) / 180)
  jeu.regarder((cap * Math.PI) / 180, 0)
  await physique.charger()
  robot.jouer(0.1)
  for (let coup = 0; coup < 4; coup++) {
    jeu.presser(touche)
    robot.jouer(0.5)
  }
  robot.jouer(2.5)
  return objets.filter((objet, n) => {
    const [px, py, pz] = physique.places.subarray(n * 7, n * 7 + 3) as unknown as [number, number, number]
    return Math.hypot(objet.x - ou.x, objet.z - ou.z) < rayon && Math.hypot(px - objet.x, py - objet.y, pz - objet.z) > assez
  }).length
}

describe('ses coups sur les objets', () => {
  it.each(['poings', 'pieds'])('avec « %s », chaque exemple réagit', async (touche) => {
    expect(await frapper(touche, [CAISSES.x, 0, CAISSES.z - 1.3, 0], CAISSES, 1.7, 0.4), 'caisses').toBeGreaterThan(1)
    expect(await frapper(touche, [MURET.x, 0, MURET.z - 1.1, 0], MURET, 1.8, 0.4), 'muret').toBeGreaterThan(3)
    expect(await frapper(touche, [VITRINE.x, 0, VITRINE.z - 1.1, 0], VITRINE, 1.8, 0.3), 'vitrine').toBeGreaterThan(40)
    expect(await frapper(touche, [COLONNES.x + COLONNES.ecart, 0, COLONNES.z - 1.2, 0], COLONNES, 2.3, 0.3), 'colonnes').toBeGreaterThan(12)
    expect(await frapper(touche, [PANTIN.x, 0, PANTIN.z - 1, 0], PANTIN, 0.6, 0.1), 'pantin').toBeGreaterThan(3)
    expect(await frapper(touche, [BOULE.x + 1.5, 0, BOULE.z, -90], { x: BOULE.x - 3.1, z: BOULE.z }, 1, 0.3), 'tour').toBeGreaterThan(5)
    expect(await frapper(touche, [VOITURE.x + 2.1, VOITURE.haut, VOITURE.z, -90], VOITURE, 1, 4), 'voiture').toBe(1)
  })
})
