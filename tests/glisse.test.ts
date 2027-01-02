import { describe, expect, it } from 'vitest'
import type { Evenement } from '../src/persos/premier/simulation/evenements'
import type { Element } from '../src/ville/elements'
import { pourChaquePerso, type RobotDe, terrainVague } from './robots'

pourChaquePerso((Robot, qui) => {
  /** Glisser n'importe où : la deuxième ne glisse que pour passer sous quelque chose. Ailleurs, la même touche la fait esquiver (`deuxieme/esquive-libre.test.ts`). */
  const enGlissant = it.skipIf(qui === 'deuxieme')

  /** Un robot qui court droit devant. Après 2,2 s, il est lancé à fond. */
  function lance(robot = new Robot(), duree = 2.2): RobotDe {
    robot.jeu.diriger(0, 1)
    return robot.jouer(duree)
  }

  /** Appuie sur Ctrl, et le garde ou non. */
  function glisser(robot: RobotDe, garde: boolean): RobotDe {
    robot.jeu.presser('glisse')
    robot.jeu.ordres.glisseGarde = garde
    return robot
  }

  const noms = (robot: RobotDe) => robot.relever().map(({ nom }) => nom)
  const dernier = <N extends Evenement['nom']>(robot: RobotDe, nom: N) =>
    robot.relever().filter((evenement): evenement is Extract<Evenement, { nom: N }> => evenement.nom === nom).at(-1)

  /** Une poutre en travers du chemin, à cette hauteur du sol. */
  const poutre = (z: number, y: number, profondeur = 0.4): Element => ({ forme: 'boite', x: 0, y, z, largeur: 60, hauteur: 0.4, profondeur, matiere: 'mur' })

  const mur = (x: number, z: number, largeur: number, profondeur: number): Element => ({ forme: 'boite', x, y: 0, z, largeur, hauteur: 4, profondeur, matiere: 'mur' })

  /** Une plateforme, avec le départ au-dessus. */
  const plateforme = (hauteur: number) =>
    new Robot({
      ...terrainVague({ forme: 'boite', x: 0, y: 0, z: 0, largeur: 6, hauteur, profondeur: 24, matiere: 'mur' }),
      depart: { x: 0, y: hauteur, z: -11, cap: 0 },
    })

  describe('glisser', () => {
    enGlissant('part tout de suite, 12 % plus vite', () => {
      const robot = lance()
      const avant = robot.corps.vitesse
      glisser(robot, false).pas()
      expect(robot.jeu.mouvement).toBe('glissade')
      expect(robot.corps.vitesse).toBeCloseTo(avant * 1.12, 1)
    })

    enGlissant('dure moins d’une demi-seconde si Ctrl est à peine touché, puis il court encore', () => {
      const robot = glisser(lance(), false)
      robot.pas()
      expect(robot.jusqua(() => robot.jeu.mouvement === 'course')).toBeLessThan(0.45)
      robot.jouer(0.2)
      expect(robot.corps.vitesse).toBeGreaterThan(12.2)
    })

    enGlissant('file de plus en plus lentement si Ctrl est gardé, puis il se relève et repart', () => {
      const robot = glisser(lance(), true)
      const depart = robot.corps.z
      robot.pas()
      const duree = robot.jusqua(() => robot.jeu.mouvement !== 'glissade')
      expect(duree).toBeGreaterThan(1.2)
      expect(duree).toBeLessThan(2)
      expect(robot.corps.z - depart).toBeGreaterThan(13)
      robot.jouer(0.3)
      expect(robot.jeu.mouvement).toBe('course')
      expect(robot.corps.vitesse).toBeGreaterThan(8.5)
    })

    enGlissant('ne lance jamais au-delà de la vitesse maximale, même en recommençant sans arrêt', () => {
      const robot = lance()
      robot.jouer(6, (temps) => {
        if (Math.round(temps * 120) % 40 === 0) glisser(robot, false)
        expect(robot.corps.vitesse).toBeLessThan(14.51)
      })
      expect(robot.corps.vitesse).toBeGreaterThan(12.2)
    })

    enGlissant('compte même si Ctrl est pressé en même temps que le départ', () => {
      const robot = new Robot()
      robot.jeu.diriger(0, 1)
      glisser(robot, true).jouer(0.15)
      expect(robot.jeu.mouvement).toBe('glissade')
      expect(robot.corps.vitesse).toBeGreaterThan(8)
    })

    enGlissant('se dirige, sans perdre de vitesse', () => {
      const robot = glisser(lance(), true)
      robot.jeu.diriger(1, 0)
      robot.jouer(0.4)
      expect(robot.corps.direction).toBeCloseTo((80 * 0.4 * Math.PI) / 180, 1)
      expect(robot.corps.vitesse).toBeGreaterThan(13)
    })

    it('passe sous un obstacle trop bas pour lui debout', () => {
      const debout = lance(new Robot(terrainVague(poutre(30, 1.25))), 1)
      debout.jusqua(() => debout.corps.z > 30)
      expect(debout.corps.y).toBeGreaterThan(1)

      const robot = new Robot(terrainVague(poutre(30, 1.25)))
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => robot.corps.z > 27)
      const avant = robot.corps.vitesse
      glisser(robot, false).jouer(0.6, () => expect(robot.corps.y).toBe(0))
      expect(robot.corps.z).toBeGreaterThan(32)
      expect(robot.corps.vitesse).toBeGreaterThan(avant * 0.98)
    })

    it('ne se relève pas et ne reste pas coincé sous un long plafond', () => {
      for (const direction of [1, 0, -1]) {
        const robot = new Robot(terrainVague(poutre(40, 1.25, 24)))
        robot.jeu.diriger(0, 1)
        robot.jusqua(() => robot.corps.z > 26)
        glisser(robot, false).jouer(0.3)
        robot.jeu.diriger(0, direction)
        robot.jusqua(() => robot.jeu.mouvement !== 'glissade', 8)
        expect(robot.corps.z < 28 || robot.corps.z > 52, `sorti à ${robot.corps.z}`).toBe(true)
      }
    })

    it('ressort d’un cul-de-sac au plafond trop bas', () => {
      const robot = glisser(lance(new Robot(terrainVague(poutre(38, 1.25, 16), mur(0, 46.5, 60, 1)))), true)
      robot.jouer(5)
      expect(robot.corps.z).toBeGreaterThan(45)
      robot.jeu.diriger(0, -1)
      robot.jusqua(() => robot.corps.z < 29.5, 5)
      robot.jouer(0.1)
      expect(robot.jeu.mouvement).toBe('course')
    })

    it('se relève même collé au fond d’un coin', () => {
      const robot = lance(new Robot(terrainVague(mur(0, 30, 60, 1), mur(-1, 10, 1, 60))))
      robot.jeu.diriger(-0.6, 1)
      glisser(robot, true).jouer(1.5)
      expect(robot.corps.z).toBeGreaterThan(29)
      expect(robot.corps.bas).toBe(false)
    })

    it('garde un saut demandé sous un obstacle, et saute à la sortie', () => {
      const robot = new Robot(terrainVague(poutre(30, 1.25, 6)))
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => robot.corps.z > 25)
      glisser(robot, true)
      robot.jusqua(() => robot.corps.z > 28)
      robot.jeu.presser('saut')
      robot.jusqua(() => !robot.corps.auSol, 1)
      expect(robot.corps.z).toBeGreaterThan(33)
      expect(robot.jeu.mouvement).toBe('saut')
    })

    enGlissant('prend de la vitesse dans une descente et en perd dans une montée', () => {
      const colline: Element = { forme: 'pente', x: 0, y: 0, z: 0, largeur: 20, hauteur: 10, profondeur: 30, matiere: 'sol' }
      const essai = (sens: number, duree: number) => {
        const z = -14 * sens
        const robot = new Robot({ ...terrainVague(colline), depart: { x: 0, y: (z + 15) / 3, z, cap: 0 } })
        robot.jeu.diriger(0, sens)
        robot.jouer(0.4)
        glisser(robot, true).jouer(duree)
        expect(robot.jeu.mouvement).toBe('glissade')
        return robot.corps.vitesse
      }
      expect(essai(-1, 1.2)).toBeGreaterThan(15)
      expect(essai(1, 0.5)).toBeLessThan(8)
    })

    it('laisse freiner et repartir dans l’autre sens', () => {
      const robot = glisser(lance(), true)
      robot.jouer(0.5)
      robot.jeu.diriger(0, -1)
      robot.pas()
      robot.pas()
      expect(robot.jeu.mouvement).toBe('demi-tour')
    })
  })

  describe('sauter pendant une glissade', () => {
    enGlissant('fait un saut comme les autres, sans perdre de vitesse', () => {
      const normal = lance().sauter(1)
      const robot = glisser(lance(), true)
      robot.jouer(0.2)
      const avant = robot.corps.vitesse
      const saut = robot.sauter(1)
      expect(saut.hauteur).toBeCloseTo(normal.hauteur, 1)
      expect(robot.corps.vitesse).toBeCloseTo(avant, 1)
    })

    enGlissant('compte encore juste après avoir glissé dans le vide', () => {
      const robot = plateforme(5)
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => robot.corps.z > 9)
      glisser(robot, true)
      robot.jusqua(() => !robot.corps.auSol)
      robot.jouer(0.08)
      robot.jeu.presser('saut')
      robot.pas()
      expect(robot.jeu.mouvement).toBe('saut')
    })
  })

  describe('rouler', () => {
    /** Court dans le vide depuis cette hauteur, et s'arrête juste après avoir touché le sol. */
    function tomber(hauteur: number, enLAir: (robot: RobotDe) => void = () => {}): RobotDe {
      const robot = plateforme(hauteur)
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => !robot.corps.auSol)
      enLAir(robot)
      robot.jusqua(() => robot.corps.auSol)
      return robot.jouer(0.02)
    }

    it('arrive tout seul quand il tombe d’assez haut', () => {
      expect(tomber(3).jeu.mouvement).toBe('roulade')
      expect(tomber(2).jeu.mouvement).toBe('course')
    })

    it('n’arrive pas après un saut ordinaire', () => {
      const robot = lance()
      robot.sauter(1)
      robot.jouer(0.02)
      expect(robot.jeu.mouvement).toBe('course')
    })

    it('arrive aussi après un long vol, même sans tomber de haut', () => {
      const robot = new Robot()
      robot.reglages.glisse.hauteurRoulade = 12
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jouer(0.8)
      robot.jeu.diriger(0, 1)
      robot.jeu.ordres.sautGarde = false
      robot.pas()
      expect(robot.jusqua(() => robot.corps.auSol)).toBeGreaterThan(1.2)
      robot.jouer(0.02)
      expect(robot.jeu.mouvement).toBe('roulade')
    })

    it('rend 10 % de vitesse, puis il court', () => {
      const robot = plateforme(3)
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => !robot.corps.auSol)
      const avant = robot.corps.vitesse
      robot.jusqua(() => robot.jeu.mouvement === 'roulade')
      expect(robot.corps.vitesse).toBeCloseTo(avant * 1.1, 1)
      robot.jouer(0.5)
      expect(robot.jeu.mouvement).toBe('course')
      expect(robot.corps.vitesse).toBeGreaterThan(avant)
    })

    enGlissant('laisse la place à une glissade si Ctrl est gardé, ou pressé juste avant le sol', () => {
      expect(tomber(5, (robot) => glisser(robot, true)).jeu.mouvement).toBe('glissade')
      const auDernierMoment = tomber(5, (robot) => {
        robot.jusqua(() => robot.corps.y < 1)
        glisser(robot, false)
      })
      expect(auDernierMoment.jeu.mouvement).toBe('glissade')
    })

    enGlissant('enchaîne sur une glissade si Ctrl est pressé pendant qu’il roule', () => {
      const robot = tomber(3)
      robot.jouer(0.1)
      glisser(robot, true).jouer(0.1)
      expect(robot.jeu.mouvement).toBe('roulade')
      robot.jouer(0.3)
      expect(robot.jeu.mouvement).toBe('glissade')
    })

    it('n’arrive pas s’il retombe sur place', () => {
      const robot = new Robot()
      robot.sauter(0.8)
      robot.jouer(0.02)
      expect(robot.jeu.hauteurDeChute).toBeGreaterThan(4)
      expect(robot.jeu.mouvement).toBe('course')
    })

    it('finit presque à l’arrêt si plus rien n’est demandé', () => {
      const robot = tomber(3, ({ jeu }) => jeu.diriger(0, 0))
      expect(robot.jeu.mouvement).toBe('roulade')
      const depart = robot.corps.z
      robot.jusqua(() => robot.jeu.mouvement === 'course')
      expect(robot.corps.vitesse).toBeLessThan(2)
      expect(robot.corps.z - depart).toBeLessThan(3)
    })

    it('ne s’impose pas quand il veut repartir dans l’autre sens', () => {
      const robot = tomber(5, (enLAir) => {
        enLAir.jusqua(() => enLAir.corps.y < 1)
        enLAir.jeu.diriger(0, -1)
      })
      expect(robot.corps.vz).toBeGreaterThan(5)
      expect(robot.jeu.mouvement).toBe('demi-tour')
    })

    it('n’empêche pas de sauter', () => {
      const robot = tomber(3)
      robot.jeu.presser('saut')
      robot.pas()
      expect(robot.jeu.mouvement).toBe('saut')
    })

    it('continue en glissade si elle finit sous un plafond trop bas', () => {
      const robot = new Robot({ ...terrainVague(poutre(14, 1.25, 12)), depart: { x: 0, y: 3, z: 2, cap: 0 } })
      robot.corps.vz = 8
      robot.corps.quitterLeSol()
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => robot.jeu.mouvement === 'roulade', 1)
      robot.jusqua(() => robot.jeu.mouvement === 'glissade', 1)
      robot.jusqua(() => robot.jeu.mouvement === 'course', 4)
      expect(robot.corps.z).toBeGreaterThan(20)
    })
  })

  describe('enchaîner les bonds', () => {
    it('gagne de la vitesse à chaque saut dès la réception, jusqu’à la limite', () => {
      const robot = lance()
      const vitesses: number[] = []
      for (let i = 0; i < 6; i++) {
        robot.sauter(0.3)
        vitesses.push(robot.corps.vitesse)
        robot.jouer(0.04)
      }
      expect(vitesses[1]).toBeGreaterThan(vitesses[0]! * 1.04)
      expect(vitesses[2]).toBeGreaterThan(vitesses[1]! * 1.03)
      expect(vitesses[5]).toBeCloseTo(14.5, 1)
      expect(dernier(robot, 'saut')?.bonds).toBe(5)
    })

    it('ne compte pas s’il a attendu au sol', () => {
      const robot = lance()
      robot.sauter(0.3)
      robot.jouer(0.4)
      robot.sauter(0.3)
      expect(dernier(robot, 'saut')?.bonds).toBe(0)
    })
  })

  describe('le super saut', () => {
    /** À l'arrêt, garde Espace pendant cette durée. */
    function charger(duree: number, robot = new Robot()): RobotDe {
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      return robot.jouer(duree)
    }

    it('se prépare tant qu’Espace est gardé à l’arrêt, et part quand il est lâché', () => {
      const robot = charger(2)
      expect(robot.jeu.mouvement).toBe('accroupi')
      robot.jeu.ordres.sautGarde = false
      robot.pas()
      expect(robot.corps.auSol).toBe(false)
      expect(dernier(robot, 'saut')?.genre).toBe('super')
    })

    it('monte à près de 5 mètres', () => {
      const { hauteur } = new Robot().sauter(0.8)
      expect(hauteur).toBeGreaterThan(4.6)
      expect(hauteur).toBeLessThan(5.3)
    })

    it('monte d’autant plus haut qu’Espace est gardé longtemps, à partir d’un saut ordinaire', () => {
      const hauteurs = [0, 0.1, 0.25, 0.4, 0.6].map((duree) => new Robot().sauter(duree).hauteur)
      expect(hauteurs[0]).toBeCloseTo(1.9, 1)
      expect(hauteurs[1]).toBeLessThan(2.3)
      for (let i = 1; i < hauteurs.length; i++) expect(hauteurs[i]).toBeGreaterThan(hauteurs[i - 1]!)
    })

    it('part vers la direction demandée pendant qu’il se prépare', () => {
      const robot = charger(0.5)
      robot.jeu.diriger(1, 0)
      robot.jouer(0.3)
      expect(robot.jeu.mouvement).toBe('accroupi')
      expect(robot.corps.vitesse).toBe(0)
      expect(robot.corps.cap).toBeCloseTo(Math.PI / 2)
      robot.jeu.ordres.sautGarde = false
      robot.jusqua(() => !robot.corps.auSol)
      robot.jusqua(() => robot.corps.auSol)
      expect(robot.corps.x).toBeGreaterThan(9)
    })

    it('ne retient pas un départ en courant : une direction juste après Espace le fait sauter tout de suite', () => {
      const robot = charger(0.08)
      robot.jeu.diriger(0, 1)
      robot.pas()
      expect(robot.jeu.mouvement).toBe('saut')
    })

    it('se prépare dès la réception si Espace a été pressé juste avant', () => {
      const robot = new Robot()
      robot.sauter(0)
      robot.jeu.presser('saut')
      robot.jusqua(() => robot.corps.vy < 0 && robot.corps.y < 0.5)
      charger(0, robot)
      robot.jusqua(() => robot.corps.auSol)
      robot.jouer(0.02)
      expect(robot.jeu.mouvement).toBe('accroupi')
    })

    it('se prépare dès qu’il ralentit sans direction, et finit de s’arrêter', () => {
      const robot = lance()
      robot.jeu.diriger(0, 0)
      robot.jusqua(() => robot.corps.vitesse < 4)
      charger(0.3, robot)
      expect(robot.jeu.mouvement).toBe('accroupi')
      expect(robot.corps.vitesse).toBe(0)
    })

    it('attend un peu si Espace est resté appuyé depuis le saut d’avant', () => {
      /** Saute, retombe à l'arrêt, et lâche Espace après cette durée au sol. */
      const retomber = (duree: number): RobotDe => {
        const robot = new Robot()
        robot.jeu.diriger(0, 1)
        charger(0.1, robot)
        robot.jeu.diriger(0, 0)
        robot.jusqua(() => robot.corps.auSol)
        robot.jouer(duree)
        robot.jeu.ordres.sautGarde = false
        return robot.jouer(0.05)
      }
      expect(retomber(0.25).corps.auSol).toBe(true)
      expect(retomber(0.6).corps.auSol).toBe(false)
    })

    it('ne dépend plus de Ctrl, qui ne fait rien à l’arrêt', () => {
      const robot = glisser(new Robot(), true).jouer(0.9)
      expect(robot.jeu.mouvement).toBe('course')
      robot.jeu.diriger(0, 1)
      robot.jouer(0.5)
      expect(robot.corps.vitesse).toBeGreaterThan(8)
    })
  })

  describe('le perso', () => {
    enGlissant('prévient de chaque mouvement une seule fois', () => {
      const robot = lance()
      noms(robot)
      glisser(robot, false).jouer(0.6)
      expect(noms(robot)).toEqual(['glissade'])
      robot.sauter(1)
      robot.jouer(0.3)
      expect(noms(robot)).toEqual(['saut', 'reception'])
    })
  })
})
