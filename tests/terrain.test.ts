import { describe, expect, it } from 'vitest'
import { Terrain } from '../src/simulation/terrain'
import type { Element } from '../src/ville/elements'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import { RobotDe, terrainVague } from './robots'

const mur = (plus: Partial<Element> = {}): Element =>
  ({ forme: 'boite', x: 0, y: 0, z: 10, largeur: 30, hauteur: 5, profondeur: 1, matiere: 'mur', ...plus }) as Element

describe('les murs', () => {
  it('l’arrêtent, même à une vitesse folle', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ role: 'limite' })))
    robot.reglages.course.croisiere = robot.reglages.course.lancee = 60
    robot.jeu.diriger(0, 1)
    robot.jouer(3)
    expect(robot.corps.z).toBeLessThan(9.5 - 0.3)
    expect(robot.corps.z).toBeGreaterThan(9)
  })

  it('le laissent filer à pleine vitesse s’il les frôle', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ cap: 78 })))
    robot.jeu.diriger(0, 1)
    robot.jouer(0.6)
    const avant = robot.corps.vitesse
    robot.jouer(0.6)
    expect(robot.corps.vitesse).toBeGreaterThan(avant * 0.97)
  })

  it('ne le font pas trembler quand il pousse dedans de biais', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague({ ...mur(), largeur: 200 } as Element))
    robot.jeu.diriger(1, 1)
    robot.jouer(1.6)
    const caps: number[] = []
    robot.jouer(0.5, () => caps.push(robot.corps.cap))
    expect(Math.max(...caps) - Math.min(...caps)).toBeLessThan(0.02)
    expect(robot.corps.vx).toBeGreaterThan(5)
  })

  it('ne le bloquent pas dans un coin : il peut toujours repartir', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur(), mur({ x: 10, z: 0, cap: 90 })))
    robot.jeu.diriger(1, 1)
    robot.jouer(3)
    robot.jeu.diriger(-1, -1)
    robot.jouer(0.5)
    expect(robot.corps.vitesse).toBeGreaterThan(8)
  })

  it('ne l’accrochent pas quand il passe dessous', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ y: 2 })))
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    expect(robot.corps.z).toBeGreaterThan(15)
  })

  it('arrêtent sa tête s’il saute sous un plafond', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ y: 2.2, z: 0, profondeur: 10 })))
    robot.jeu.presser('saut')
    let haut = 0
    robot.jouer(1, () => (haut = Math.max(haut, robot.corps.y)))
    expect(haut).toBeCloseTo(0.5, 2)
    expect(robot.corps.auSol).toBe(true)
  })
})

describe('les marches et les pentes', () => {
  it('monte une marche basse sans ralentir', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ hauteur: 0.4, profondeur: 20, z: 20 })))
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    expect(robot.corps.y).toBe(0.4)
    expect(robot.corps.vitesse).toBeGreaterThan(12)
    expect(robot.corps.auSol).toBe(true)
  })

  it('est arrêté par une marche trop haute, au bord du terrain', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ hauteur: 0.6, role: 'limite' })))
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    expect(robot.corps.y).toBe(0)
    expect(robot.corps.z).toBeLessThan(9.5)
  })

  const rampe: Element = { forme: 'pente', x: 0, y: 0, z: 10, largeur: 6, hauteur: 2, profondeur: 6, matiere: 'corail' }

  it('passe d’une rampe à sa plateforme sans décoller ni faire de cran', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(rampe, mur({ z: 23, hauteur: 2, profondeur: 20 })))
    robot.jeu.diriger(0, 1)
    let creux = 0
    let avant = 0
    robot.jouer(1.8, () => {
      expect(robot.corps.auSol).toBe(true)
      creux = Math.min(creux, robot.corps.y - avant)
      avant = robot.corps.y
    })
    expect(robot.corps.y).toBe(2)
    expect(creux).toBeGreaterThan(-1e-6)
  })

  it('redescend une rampe en restant collé au sol', () => {
    const robot = new RobotDe(new Pouvoirs(), {
      ...terrainVague({ ...rampe, cap: 180 }, mur({ z: -3, hauteur: 2, profondeur: 20 })),
      depart: { x: 0, y: 2, z: -5, cap: 0 },
    })
    robot.jeu.diriger(0, 1)
    robot.jouer(2, () => expect(robot.corps.auSol).toBe(true))
    expect(robot.corps.y).toBe(0)
  })

  it('décolle au bout d’une rampe qui donne dans le vide', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(rampe))
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => !robot.corps.auSol)
    expect(robot.corps.vy).toBeGreaterThan(3)
    let haut = 0
    robot.jouer(0.5, () => (haut = Math.max(haut, robot.corps.y)))
    expect(haut).toBeGreaterThan(2.2)
  })

  it('se pose sur une rampe raide en sautant vers elle, même s’il monte encore', () => {
    const raide: Element = { ...rampe, hauteur: 5, profondeur: 5 }
    for (let elan = 0.2; elan < 4; elan += 0.3) {
      const robot = new RobotDe(new Pouvoirs(), terrainVague(raide))
      const { corps, jeu } = robot
      corps.placer(0, 0, 7.5 - elan, 0)
      corps.vz = 11
      jeu.diriger(0, 1)
      jeu.presser('saut')
      jeu.ordres.sautGarde = true
      robot.jouer(0.5, () => {
        const sol = jeu.terrain.sol(corps.x, corps.z, 0.02, 30)!.hauteur
        expect(corps.y, `départ à ${elan.toFixed(1)} m`).toBeGreaterThan(sol - 0.02)
      })
    }
  })

  it('attrape une plateforme ratée de peu', () => {
    const robot = new RobotDe(new Pouvoirs(), terrainVague(mur({ z: 20, hauteur: 2, profondeur: 16 })))
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > 7)
    robot.sauter(1)
    expect(robot.corps.y).toBe(2)
  })

  it('tient debout tout au bord d’une plateforme', () => {
    const robot = new RobotDe(new Pouvoirs(), {
      ...terrainVague(mur({ z: 0, hauteur: 2, profondeur: 4 })),
      depart: { x: 0, y: 2, z: 2.15, cap: 0 },
    })
    robot.jouer(0.5)
    expect(robot.corps.y).toBe(2)
  })
})

describe('un rayon', () => {
  const terrain = new Terrain([
    mur({ x: 0, z: 10 }),
    { forme: 'cylindre', x: 0, y: 0, z: -10, rayon: 1, hauteur: 4, matiere: 'mur' },
    { forme: 'pente', x: 20, y: 0, z: 0, largeur: 4, hauteur: 4, profondeur: 4, matiere: 'mur' },
  ])

  it('touche le mur au bon endroit, avec la bonne direction', () => {
    const impact = terrain.rayon(0, 1, 0, 0, 0, 1, 50)!
    expect(impact.distance).toBeCloseTo(9.5)
    expect([impact.nx, impact.ny, impact.nz]).toEqual([expect.closeTo(0), expect.closeTo(0), expect.closeTo(-1)])
  })

  it('touche un cylindre', () => {
    expect(terrain.rayon(0, 1, 0, 0, 0, -1, 50)!.distance).toBeCloseTo(9)
  })

  it('touche le dessus d’une pente', () => {
    const impact = terrain.rayon(20, 10, 0, 0, -1, 0, 50)!
    expect(impact.distance).toBeCloseTo(8)
    expect(impact.ny).toBeCloseTo(Math.SQRT1_2)
    expect(impact.nz).toBeCloseTo(-Math.SQRT1_2)
  })

  it('ne touche rien au-delà de sa longueur, ni au-dessus des murs', () => {
    expect(terrain.rayon(0, 1, 0, 0, 0, 1, 9)).toBeNull()
    expect(terrain.rayon(0, 6, 0, 0, 0, 1, 50)).toBeNull()
  })
})
