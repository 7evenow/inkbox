import { describe, expect, it } from 'vitest'
import { ConsignesDuPremier } from '../../src/persos/premier/affichage/consignes'
import { VueDuPremier } from '../../src/persos/premier/affichage/vue'
import type { Element } from '../../src/ville/elements'
import { Tournage } from '../tournage'
import { Robot, terrainVague } from './robots'

const filmer = (robot: Robot) => new Tournage(robot, new VueDuPremier(), new ConsignesDuPremier())

describe('la caméra suit ses pouvoirs', () => {
  it('propulsé par un bord, il la distance d’abord, puis elle vient plus près, et voit plus large', () => {
    const robot = new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 22, largeur: 20, hauteur: 9, profondeur: 20, matiere: 'mur' }))
    const { corps, jeu } = robot
    const film = filmer(robot)
    const { camera, vue } = film
    corps.vz = 8
    jeu.diriger(0, 1)
    jeu.regarder(0, 0.55)
    jeu.presser('fouet')
    robot.jusqua(() => jeu.mouvement === 'catapulte', 2)
    const suivre = (jusque: () => boolean) => {
      const vues: { loin: number; champ: number }[] = []
      for (let i = 0; i < 180 && !jusque(); i++) {
        film.image()
        vues.push({ loin: camera.oeil.position.distanceTo({ x: vue.x, y: vue.y + 1, z: vue.z }), champ: camera.oeil.fov })
      }
      return vues
    }
    suivre(() => jeu.pouvoirs.fouet.reste < 0.2)
    jeu.presser('saut')
    const avant = suivre(() => jeu.mouvement === 'fusée').at(-1)!
    const pendant = suivre(() => jeu.mouvement !== 'fusée' || jeu.depuisDebut > 0.6)
    expect(Math.max(...pendant.map(({ loin }) => loin))).toBeGreaterThan(avant.loin + 0.5)
    expect(Math.max(...pendant.map(({ champ }) => champ))).toBeGreaterThan(avant.champ + 14)
    expect(pendant.at(-1)!.loin).toBeLessThan(avant.loin)
  })

  it('montre un duel en l’air de côté, sans toucher aux commandes, puis revient dans son dos', () => {
    const mannequins = [{ x: 0, y: 0, z: 2, cap: 180 }]
    const mur: Element = { forme: 'boite', x: 1.7, y: 0, z: 3, largeur: 1, hauteur: 9, profondeur: 20, matiere: 'mur' }
    // Loin de tout, puis avec un mur juste du côté où elle voudrait passer.
    const decales = [terrainVague(), terrainVague(mur)].map((ville) => {
      const robot = new Robot({ ...ville, mannequins })
      const { jeu } = robot
      const film = filmer(robot)
      const { camera, vue } = film
      Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
      let decale = 0
      for (let i = 0; i < 60 * 5; i++) {
        jeu.pouvoirs.gardes.frappe = i < 24
        if (i === 0 || (i < 100 && !robot.corps.auSol)) jeu.presser('frappe')
        film.image()
        const { x, z } = camera.oeil.position
        decale = Math.max(decale, Math.abs(Math.atan2(x - vue.x, vue.z - z)))
        expect(film.cache, `image ${i}`).toBe(false)
      }
      expect(camera.lacet).toBeCloseTo(0, 5)
      expect(camera.oeil.position.x).toBeCloseTo(0, 1)
      return decale
    })
    expect(decales[0]).toBeGreaterThan(0.7)
  })
})
