import { describe, expect, it } from 'vitest'
import { pourChaquePerso, type RobotDe } from './robots'

pourChaquePerso((Robot) => {
  /** Un petit parcours : course, virages, sauts et glissades, décidé par l'heure. */
  function parcours(robot: RobotDe) {
    let dernierSaut = -1
    return (temps: number) => {
      const angle = Math.sin(temps * 1.7) * 1.4
      robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
      const numero = Math.floor((temps + 1e-9) / 0.9)
      robot.jeu.ordres.sautGarde = numero % 2 === 0
      robot.jeu.ordres.glisseGarde = numero % 3 === 1
      if (numero > dernierSaut) {
        dernierSaut = numero
        if (numero % 3 === 1) robot.jeu.presser('glisse')
        else robot.jeu.presser('saut')
      }
    }
  }

  describe('le temps', () => {
    it('donne exactement le même parcours à 30, 60, 75, 144 et 240 images par seconde', () => {
      const arrivees = [30, 60, 75, 144, 240].map((images) => {
        const robot = new Robot()
        robot.jouerEnImages(12, images, parcours(robot))
        const { x, y, z } = robot.corps
        return { x, y, z }
      })
      for (const arrivee of arrivees) expect(arrivee).toEqual(arrivees[0])
    })
  })
})
