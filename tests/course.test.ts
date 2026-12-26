import { describe, expect, it } from 'vitest'
import { pourChaquePerso } from './robots'

pourChaquePerso((Robot) => {
  describe('courir', () => {
    it('atteint la vitesse de croisière presque tout de suite', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 1)
      expect(robot.jusqua(() => robot.corps.vitesse >= 8.8)).toBeLessThan(0.23)
    })

    it('se lance à fond en moins de deux secondes', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 1)
      const temps = robot.jusqua(() => robot.corps.vitesse >= 12.15)
      expect(temps).toBeGreaterThan(1.4)
      expect(temps).toBeLessThan(2)
    })

    it('s’arrête en moins d’une demi-seconde', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 1)
      robot.jouer(0.4)
      const depart = robot.corps.z
      robot.jeu.diriger(0, 0)
      expect(robot.jusqua(() => robot.corps.vitesse === 0)).toBeLessThan(0.45)
      expect(robot.corps.z - depart).toBeLessThan(2.4)
    })

    it('prend un virage à angle droit en un cinquième de seconde, presque sans ralentir', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 1)
      robot.jouer(0.4)
      const avant = robot.corps.vitesse
      robot.jeu.diriger(1, 0)
      const temps = robot.jusqua(() => Math.abs(robot.corps.vz) < 0.02 * robot.corps.vx)
      expect(temps).toBeLessThan(0.22)
      expect(robot.corps.vitesse).toBeGreaterThan(avant * 0.95)
    })

    it('part dans n’importe quelle direction sans délai', () => {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2
        const robot = new Robot()
        robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
        robot.jouer(0.1)
        expect(robot.corps.x * Math.sin(angle) + robot.corps.z * Math.cos(angle)).toBeGreaterThan(0.17)
      }
    })

    it('marche doucement si le manche est à peine poussé', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 0.3)
      robot.jouer(1.5)
      expect(robot.corps.vitesse).toBeCloseTo(8.8 * 0.3, 1)
    })
  })
})
