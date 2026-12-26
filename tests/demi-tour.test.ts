import { describe, expect, it } from 'vitest'
import { angleCourt } from '../src/commun/maths'
import { pourChaquePerso, type RobotDe } from './robots'

pourChaquePerso((Robot) => {
  /** Un robot qui court droit devant depuis une seconde. */
  function lance(): RobotDe {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    return robot.jouer(1)
  }

  /** Demande une direction, en degrés par rapport à sa course, et mesure sa vitesse la plus basse. */
  function changer(robot: RobotDe, degres: number): number {
    const angle = (degres / 180) * Math.PI
    let plusBasse = Infinity
    robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
    robot.jouer(0.6, () => (plusBasse = Math.min(plusBasse, robot.corps.vitesse)))
    return plusBasse
  }

  describe('repartir dans l’autre sens', () => {
    it('freine sur sa ligne, puis repart, en une demi-seconde', () => {
      const robot = lance()
      robot.jeu.diriger(0, -1)
      expect(robot.jusqua(() => robot.corps.vz <= 0)).toBeLessThan(0.27)
      expect(robot.jusqua(() => robot.corps.vz <= -8.5)).toBeLessThan(0.25)
      expect(Math.abs(robot.corps.x)).toBeLessThan(0.01)
    })

    it('regarde devant lui en freinant, et se retourne au moment de repartir', () => {
      const robot = lance()
      robot.jeu.diriger(0, -1)
      robot.jusqua(() => robot.corps.vitesse < 4)
      expect(Math.abs(robot.corps.cap)).toBeLessThan(0.01)
      robot.jusqua(() => robot.corps.vz <= 0)
      robot.jouer(0.08)
      expect(Math.abs(angleCourt(robot.corps.cap - Math.PI))).toBeLessThan(0.01)
    })

    it('tourne sans s’arrêter jusqu’à l’angle droit, et freine au-delà', () => {
      for (const degres of [45, 90, -90]) expect(changer(lance(), degres)).toBeGreaterThan(8)
      for (const degres of [135, -135, 180]) expect(changer(lance(), degres)).toBeLessThan(0.5)
    })

    it('reprend sa course si on change d’avis pendant qu’il freine', () => {
      const robot = lance()
      robot.jeu.diriger(0, -1)
      robot.jouer(0.1)
      expect(robot.jeu.mouvement).toBe('demi-tour')
      expect(changer(robot, 0)).toBeGreaterThan(4)
      expect(robot.corps.vz).toBeGreaterThan(8.5)
    })

    it('peut sauter pendant qu’il freine', () => {
      const robot = lance()
      robot.jeu.diriger(0, -1)
      robot.jouer(0.1)
      expect(robot.sauter(0.3).hauteur).toBeGreaterThan(1)
    })

    it('garde l’ancien virage si l’angle est réglé à 180', () => {
      const robot = lance()
      robot.reglages.course.angleDemiTour = 180
      expect(changer(robot, 180)).toBeGreaterThan(8)
    })
  })
})
