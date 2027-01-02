import { describe, expect, it } from 'vitest'
import { ConsignesDuDeuxieme } from '../../src/persos/deuxieme/affichage/consignes'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import { Tournage } from '../tournage'
import { Robot, terrainVague } from './robots'

/** Deux toits face à face, à 24 m : elle court sur le premier, puis file vers le bord de l'autre. */
function filmer() {
  const robot = new Robot({
    ...terrainVague(
      { forme: 'boite', x: 0, y: 0, z: 0, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
      { forme: 'boite', x: 0, y: 0, z: 104, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
    ),
    depart: { x: 0, y: 20, z: 24, cap: 0 },
  })
  const film = new Tournage(robot, new VueDuDeuxieme(), new ConsignesDuDeuxieme())
  const { camera, vue } = film
  const tourner = (duree: number) =>
    Array.from({ length: Math.round(duree * 60) }, () => {
      film.image()
      return { loin: camera.oeil.position.distanceTo({ x: vue.x, y: vue.y + 1, z: vue.z }), vite: vue.vitesse }
    })
  robot.jeu.diriger(0, 1)
  const court = tourner(1.4).at(-1)!.loin
  robot.jeu.presser('propulsion')
  return { robot, court, tourner }
}

describe('la caméra pendant sa propulsion', () => {
  it('peine à la suivre : elle la distance, mais jamais de trop', () => {
    const { court, tourner } = filmer()
    const plusLoin = Math.max(...tourner(0.8).map(({ loin }) => loin))
    expect(plusLoin).toBeGreaterThan(court + 0.8)
    expect(plusLoin).toBeLessThan(court + 5)
  })

  it('la retrouve dès qu’elle s’arrête', () => {
    const { robot, court, tourner } = filmer()
    tourner(0.8)
    robot.jeu.diriger(0, 0)
    const apres = tourner(1.6)
    const arretee = apres.findIndex(({ vite }) => vite < 3)
    expect(apres[arretee + 15]!.loin).toBeLessThan(court + 0.3)
  })
})
