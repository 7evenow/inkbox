import { describe, expect, it } from 'vitest'
import { pourChaquePerso, type RobotDe, terrainVague } from './robots'

pourChaquePerso((Robot) => {
  /** Un robot qui court déjà à fond. */
  function lance(robot = new Robot()): RobotDe {
    robot.jeu.diriger(0, 1)
    robot.jouer(2.2)
    return robot
  }

  describe('sauter', () => {
    it('fait un grand saut si Espace est gardé', () => {
      const saut = lance().sauter(1)
      expect(saut.hauteur).toBeCloseTo(1.9, 1)
      expect(saut.longueur).toBeGreaterThan(10.4)
      expect(saut.longueur).toBeLessThan(11.4)
    })

    it('fait un petit saut si Espace est à peine touché', () => {
      const saut = lance().sauter(0.05)
      expect(saut.hauteur).toBeGreaterThan(0.75)
      expect(saut.hauteur).toBeLessThan(1.05)
      expect(saut.longueur).toBeLessThan(6.6)
    })

    it('ne perd pas de vitesse à la réception', () => {
      const robot = lance()
      const avant = robot.corps.vitesse
      robot.sauter(1)
      robot.jouer(0.1)
      expect(robot.corps.vitesse).toBeGreaterThan(avant * 0.99)
    })

    it('accepte un appui juste avant de toucher le sol', () => {
      const robot = lance()
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jusqua(() => robot.corps.vy < 0)
      robot.jeu.ordres.sautGarde = false
      robot.jusqua(() => robot.corps.y < 0.9)
      robot.jeu.presser('saut')
      robot.jusqua(() => robot.corps.auSol, 0.2)
      robot.jouer(0.02)
      expect(robot.jeu.mouvement).toBe('saut')
    })

    const plateforme = () =>
      new Robot({
        ...terrainVague({ forme: 'boite', x: 0, y: 0, z: 0, largeur: 6, hauteur: 5, profondeur: 20, matiere: 'mur' }),
        depart: { x: 0, y: 5, z: 0, cap: 0 },
      })

    it('accepte un appui juste après avoir quitté le bord', () => {
      const robot = plateforme()
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => !robot.corps.auSol)
      robot.jouer(0.08)
      robot.jeu.presser('saut')
      robot.jouer(0.05)
      expect(robot.corps.vy).toBeGreaterThan(5)
    })

    it('tombe à une vitesse limitée', () => {
      const robot = new Robot({ ...terrainVague(), depart: { x: 0, y: 200, z: 0, cap: 0 } })
      // Sans la chute au choix de l'explosive, qui la ralentit à plat.
      const { reglages } = robot.jeu.pouvoirs as unknown as { reglages: { chute?: { seule: number } } }
      if (reglages.chute) reglages.chute.seule = 99
      robot.jouer(3)
      expect(robot.corps.vy).toBeCloseTo(-27)
    })

    it('corrige sa trajectoire en l’air', () => {
      const robot = lance()
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jouer(0.1)
      robot.jeu.diriger(1, 0)
      robot.jouer(0.4)
      expect(robot.corps.vx).toBeGreaterThan(5)
    })
  })

  describe('le second saut', () => {
    /** Un robot au milieu de son premier saut. */
    function enLAir(): RobotDe {
      const robot = lance()
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jouer(0.35)
      robot.relever()
      return robot
    }
    const sauts = (robot: RobotDe) => robot.relever().filter(({ nom }) => nom === 'second saut').length

    it('repart vers le haut, une seule fois par vol', () => {
      const robot = enLAir()
      const { y } = robot.corps
      robot.presser()
      robot.pas()
      expect(robot.jeu.mouvement).toBe('second saut')
      expect(robot.corps.vy).toBeGreaterThan(8.5)
      robot.jusqua(() => robot.corps.vy < 0)
      expect(robot.corps.y).toBeGreaterThan(y + 1)
      expect(sauts(robot)).toBe(1)

      robot.presser()
      robot.pas()
      expect(robot.corps.vy).toBeLessThan(0)
      expect(sauts(robot)).toBe(0)
    })

    it('un appui bref le fait monter en entier', () => {
      const robot = enLAir()
      const { y } = robot.corps
      robot.presser()
      robot.pas()
      expect(robot.jeu.mouvement).toBe('second saut')
      robot.jusqua(() => robot.corps.vy < 0)
      expect(robot.corps.y - y).toBeGreaterThan(1.6)
    })

    it('repart où il pousse, même dans l’autre sens, sans perdre de vitesse', () => {
      for (const [x, z] of [[1, 0], [0, -1], [-1, 0], [0, 1]] as const) {
        const robot = enLAir()
        const avant = robot.corps.vitesse
        robot.jeu.diriger(x, z)
        robot.presser()
        robot.pas()
        expect(robot.corps.vx).toBeCloseTo(x * avant, 0)
        expect(robot.corps.vz).toBeCloseTo(z * avant, 0)
      }
      // Sans élan, il prend quand même une bonne allure.
      const lent = new Robot({ ...terrainVague(), depart: { x: 0, y: 40, z: 0, cap: 0 } })
      lent.jouer(0.3)
      lent.jeu.diriger(1, 0)
      lent.presser()
      lent.pas()
      expect(lent.corps.vx).toBeGreaterThan(5.5)
    })

    it('sans direction, il monte et garde son élan', () => {
      const robot = enLAir()
      robot.jeu.diriger(0, 0)
      const { vz } = robot.corps
      robot.presser()
      robot.pas()
      expect(robot.corps.vz).toBeCloseTo(vz, 0)
    })

    it('revient en touchant le sol', () => {
      const robot = enLAir()
      robot.presser()
      robot.pas()
      robot.jusqua(() => robot.corps.auSol)
      robot.jouer(0.5)
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jouer(0.35)
      robot.relever()
      robot.presser()
      robot.pas()
      expect(sauts(robot)).toBe(1)
    })

    it('laisse la place au bond quand il est tout près du sol', () => {
      const robot = enLAir()
      robot.jusqua(() => robot.corps.vy < 0)
      robot.jeu.ordres.sautGarde = false
      robot.jusqua(() => robot.corps.y < 0.6)
      robot.jeu.presser('saut')
      robot.jusqua(() => robot.corps.auSol, 0.2)
      robot.jouer(0.02)
      expect(robot.jeu.mouvement).toBe('saut')
      expect(robot.jeu.bonds).toBe(1)
      expect(sauts(robot)).toBe(0)
    })

    it('marche aussi en tombant d’un toit', () => {
      const robot = new Robot({ ...terrainVague(), depart: { x: 0, y: 40, z: 0, cap: 0 } })
      robot.jouer(0.8)
      expect(robot.corps.vy).toBeLessThan(-10)
      robot.presser()
      robot.pas()
      expect(robot.corps.vy).toBeGreaterThan(8)
    })

    it('un seul mur ne suffit pas pour monter sans fin', () => {
      const robot = new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 6, largeur: 60, hauteur: 80, profondeur: 4, matiere: 'mur' }))
      robot.jeu.diriger(0, 1)
      robot.jeu.ordres.sautGarde = true
      let sommet = 0
      robot.jouer(12, (temps) => {
        if (Math.round(temps * 120) % 25 === 0) robot.jeu.presser('saut')
        sommet = Math.max(sommet, robot.corps.y)
      })
      expect(sommet).toBeLessThan(14)
    })

    it('se retire dans les réglages', () => {
      const robot = new Robot()
      robot.reglages.saut.enLAir = 0
      robot.jeu.revenir()
      robot.jeu.presser('saut')
      robot.jouer(0.35)
      robot.relever()
      robot.presser()
      robot.pas()
      expect(sauts(robot)).toBe(0)
    })
  })
})
