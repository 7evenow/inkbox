import { describe, expect, it } from 'vitest'
import type { Evenement } from '../src/simulation/jeu'
import type { Element } from '../src/ville/elements'
import { Robot, terrainVague } from './robots'

/** Un robot qui court droit devant. Après 2,2 s, il est lancé à fond. */
function lance(robot = new Robot(), duree = 2.2): Robot {
  robot.jeu.diriger(0, 1)
  return robot.jouer(duree)
}

/** Appuie sur Maj, et le garde ou non. */
function glisser(robot: Robot, garde: boolean): Robot {
  robot.jeu.demanderGlisse()
  robot.jeu.ordres.glisseGarde = garde
  return robot
}

const noms = (robot: Robot) => robot.jeu.relever().map(({ nom }) => nom)
const dernier = <N extends Evenement['nom']>(robot: Robot, nom: N) =>
  robot.jeu.relever().filter((evenement): evenement is Extract<Evenement, { nom: N }> => evenement.nom === nom).at(-1)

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
  it('part tout de suite, 12 % plus vite', () => {
    const robot = lance()
    const avant = robot.corps.vitesse
    glisser(robot, false).pas()
    expect(robot.jeu.mouvement).toBe('glissade')
    expect(robot.corps.vitesse).toBeCloseTo(avant * 1.12, 1)
  })

  it('dure moins d’une demi-seconde si Maj est à peine touché, puis il court encore', () => {
    const robot = glisser(lance(), false)
    robot.pas()
    expect(robot.jusqua(() => robot.jeu.mouvement === 'course')).toBeLessThan(0.45)
    robot.jouer(0.2)
    expect(robot.corps.vitesse).toBeGreaterThan(12.2)
  })

  it('file de plus en plus lentement si Maj est gardé, puis il se relève et repart', () => {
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

  it('ne lance jamais au-delà de la vitesse maximale, même en recommençant sans arrêt', () => {
    const robot = lance()
    robot.jouer(6, (temps) => {
      if (Math.round(temps * 120) % 40 === 0) glisser(robot, false)
      expect(robot.corps.vitesse).toBeLessThan(14.51)
    })
    expect(robot.corps.vitesse).toBeGreaterThan(12.2)
  })

  it('compte même si Maj est pressé en même temps que le départ', () => {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    glisser(robot, true).jouer(0.15)
    expect(robot.jeu.mouvement).toBe('glissade')
    expect(robot.corps.vitesse).toBeGreaterThan(8)
  })

  it('se dirige, sans perdre de vitesse', () => {
    const robot = glisser(lance(), true)
    robot.jeu.diriger(1, 0)
    robot.jouer(0.4)
    expect(robot.corps.direction).toBeCloseTo((80 * 0.4 * Math.PI) / 180, 1)
    expect(robot.corps.vitesse).toBeGreaterThan(13)
  })

  it('passe sous un obstacle où il se cogne debout', () => {
    const debout = lance(new Robot(terrainVague(poutre(30, 1.25))), 5)
    expect(debout.corps.z).toBeLessThan(30)

    const robot = new Robot(terrainVague(poutre(30, 1.25)))
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > 27)
    const avant = robot.corps.vitesse
    glisser(robot, false).jouer(0.6)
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
    robot.jusqua(() => robot.corps.z > 26)
    glisser(robot, true)
    robot.jusqua(() => robot.corps.z > 28)
    robot.jeu.demanderSaut()
    robot.jusqua(() => !robot.corps.auSol, 1)
    expect(robot.corps.z).toBeGreaterThan(33)
    expect(robot.jeu.mouvement).toBe('saut long')
  })

  it('prend de la vitesse dans une descente et en perd dans une montée', () => {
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

describe('le saut long', () => {
  it('va plus loin et moins haut qu’un saut, et sort plus vite', () => {
    const normal = lance().sauter(1)
    const robot = glisser(lance(), true)
    robot.jouer(0.2)
    const long = robot.sauter(1)
    expect(long.hauteur).toBeLessThan(normal.hauteur * 0.85)
    expect(long.longueur).toBeGreaterThan(normal.longueur * 0.95)
    expect(robot.corps.vitesse).toBeGreaterThan(14)
    expect(dernier(robot, 'saut')?.genre).toBe('long')
  })

  it('part encore juste après avoir glissé dans le vide', () => {
    const robot = plateforme(5)
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > 9)
    glisser(robot, true)
    robot.jusqua(() => !robot.corps.auSol)
    robot.jouer(0.08)
    robot.jeu.demanderSaut()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('saut long')
  })
})

describe('rouler', () => {
  /** Saute, et appuie sur Maj juste avant de toucher le sol. */
  function retomber(): Robot {
    const robot = lance()
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    const { corps } = robot
    robot.jusqua(() => corps.vy < 0 && corps.y < 1)
    glisser(robot, false)
    robot.jusqua(() => corps.auSol)
    return robot.jouer(0.02)
  }

  /** Court dans le vide depuis cette hauteur, avec Maj gardé tout du long ou pas du tout. */
  function tomber(hauteur: number, garde: boolean): Robot {
    const robot = plateforme(hauteur)
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => !robot.corps.auSol)
    if (garde) glisser(robot, true)
    robot.jusqua(() => robot.corps.auSol)
    return robot.jouer(0.02)
  }

  it('rend 10 % de vitesse si Maj est pressé juste avant le sol', () => {
    const robot = retomber()
    expect(robot.jeu.mouvement).toBe('roulade')
    expect(robot.corps.vitesse).toBeCloseTo(12.2 * 1.1, 1)
    expect(dernier(robot, 'roulade')?.nette).toBe(true)
    robot.jouer(0.5)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.corps.vitesse).toBeGreaterThan(12.8)
  })

  it('roule sans gagner de vitesse si Maj est gardé depuis trop longtemps', () => {
    const robot = tomber(2.4, true)
    expect(robot.jeu.mouvement).toBe('roulade')
    expect(robot.corps.vitesse).toBeCloseTo(tomber(2.4, false).corps.vitesse, 0)
    expect(dernier(robot, 'roulade')?.nette).toBe(false)
  })

  it('roule tout seul après une grande chute, et court simplement après une petite', () => {
    expect(tomber(6, false).jeu.mouvement).toBe('roulade')
    expect(tomber(1.5, false).jeu.mouvement).toBe('course')
  })

  it('n’empêche pas de sauter', () => {
    const robot = retomber()
    robot.jeu.demanderSaut()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('saut')
  })

  it('continue en glissade si elle finit sous un plafond trop bas', () => {
    const robot = new Robot({ ...terrainVague(poutre(14, 1.25, 12)), depart: { x: 0, y: 3, z: 0, cap: 0 } })
    robot.corps.vz = 8
    robot.corps.y = 3
    robot.corps.quitterLeSol()
    robot.jeu.diriger(0, 1)
    robot.jouer(0.25)
    glisser(robot, false)
    robot.jusqua(() => robot.corps.auSol)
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
  /** Garde Maj à l'arrêt pendant une durée, puis saute. */
  function charger(duree: number): Robot {
    const robot = new Robot()
    glisser(robot, true).jouer(duree)
    return robot
  }

  it('monte à près de 5 mètres après s’être accroupi', () => {
    const robot = charger(0.9)
    expect(robot.jeu.mouvement).toBe('accroupi')
    const saut = robot.sauter(2)
    expect(saut.hauteur).toBeGreaterThan(4.6)
    expect(saut.hauteur).toBeLessThan(5.3)
    expect(dernier(robot, 'saut')?.genre).toBe('super')
  })

  it('monte moins haut s’il n’a pas eu le temps de se ramasser', () => {
    const [court, long] = [charger(0.3).sauter(2).hauteur, charger(0.6).sauter(2).hauteur]
    expect(court).toBeGreaterThan(2.1)
    expect(long).toBeGreaterThan(court + 0.8)
  })

  it('laisse le temps de prendre une direction avant de sauter', () => {
    const robot = charger(0.9)
    robot.jeu.diriger(0, 1)
    robot.jouer(0.12)
    const saut = robot.sauter(2)
    expect(saut.hauteur).toBeGreaterThan(4.6)
    expect(saut.longueur).toBeGreaterThan(8)
  })

  it('se perd s’il se relève sans sauter', () => {
    const robot = charger(0.9)
    robot.jeu.ordres.glisseGarde = false
    robot.jouer(0.4)
    expect(robot.sauter(2).hauteur).toBeLessThan(2)
  })

  it('n’empêche jamais de repartir : une direction suffit, même avec Maj gardé', () => {
    const robot = charger(0.5)
    robot.jeu.diriger(0, 1)
    robot.jouer(0.4)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.corps.vitesse).toBeGreaterThan(8)
  })
})

describe('le perso', () => {
  it('prévient de chaque mouvement une seule fois', () => {
    const robot = lance()
    noms(robot)
    glisser(robot, false).jouer(0.6)
    expect(noms(robot)).toEqual(['glissade'])
    robot.sauter(1)
    robot.jouer(0.3)
    expect(noms(robot)).toEqual(['saut', 'reception'])
  })
})
