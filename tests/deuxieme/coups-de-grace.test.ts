import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Attaque } from '../../src/persos/deuxieme/simulation/combat/coups'
import { SCENES } from '../../src/persos/deuxieme/simulation/combat/jauge'
import type { Partition } from '../../src/persos/deuxieme/simulation/combat/partition'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Element } from '../../src/ville/elements'
import { attaquer, face, faceALaBande, lui, marteler } from './face-a-face'
import { prendre } from './manettes'
import type { Robot } from './robots'

const TOUTES = (['poings', 'pieds'] satisfies Attaque[]).flatMap((avec) => SCENES[avec].map((partition, laquelle) => ({ nom: partition.nom, avec, laquelle, partition })))
type Une = Pick<(typeof TOUTES)[number], 'avec' | 'laquelle'>
const celle = (cherchee: string): Une => TOUTES.find(({ nom }) => nom === cherchee)!

/** Sa mèche est au bout, et c'est le tour de celle-là. `miroir` : elle est armée de l'autre côté. */
function prete(robot: Robot, { avec, laquelle }: Une = { avec: 'poings', laquelle: 0 }, miroir = false): Robot {
  const { combat } = robot.jeu.pouvoirs
  Object.assign(combat.jauge, { part: 1, avec, tour: { poings: laquelle, pieds: laquelle } })
  combat.aGauche = miroir
  robot.relever()
  return robot
}

/** Jusqu'au bout de son geste. `chaque` : à chaque pas. Rend tout ce qui s'est passé. */
function jouerLaScene(robot: Robot, chaque: () => void = () => undefined): Evenement[] {
  const vus = [...robot.relever()]
  robot.jusqua(() => {
    vus.push(...robot.relever())
    chaque()
    return robot.jeu.pouvoirs.combat.jauge.scene === null
  }, 6)
  return vus
}

const combien = (vus: readonly Evenement[], nom: Evenement['nom']): number => vus.filter((vu) => vu.nom === nom).length

describe('sa mèche', () => {
  it('brûle à chaque coup qui touche, pas dans le vide', () => {
    const seule = face([])
    for (let i = 0; i < 8; i++) {
      seule.jeu.presser('poings')
      seule.jouer(0.2)
    }
    expect(seule.jeu.pouvoirs.combat.jauge.part).toBe(0)
    const robot = face([[1.4]])
    robot.jeu.presser('poings')
    robot.jusqua(() => robot.relever().some((vu) => vu.nom === 'touché' && !vu.leger), 1)
    expect(robot.jeu.pouvoirs.combat.jauge.part).toBeGreaterThan(0)
    expect(robot.jeu.pouvoirs.combat.jauge.part).toBeLessThan(0.1)
  })

  it('arrive au bout en se battant, et le dit une seule fois', () => {
    const robot = face([[2], [3, 1], [3, -1]])
    robot.jeu.pouvoirs.reglages.combat.finisher = 6
    let prets = 0
    for (let i = 0; i < 120; i++) {
      robot.jeu.presser(i % 2 ? 'poings' : 'pieds')
      robot.jouer(0.05)
      prets += combien(robot.relever(), 'finisher prêt')
    }
    expect(robot.jeu.pouvoirs.combat.jauge.prete).toBe(true)
    expect(prets).toBe(1)
  })

  it('à 0, elle ne brûle jamais', () => {
    const robot = face([[1.4]])
    robot.jeu.pouvoirs.reglages.combat.finisher = 0
    marteler(robot, ['poings'], 3)
    expect(robot.jeu.pouvoirs.combat.jauge.part).toBe(0)
  })

  it('elle finit avec ce avec quoi elle vient de frapper', () => {
    for (const avec of ['poings', 'pieds'] satisfies Attaque[]) {
      const robot = face([[1.4]])
      marteler(robot, [avec], 1)
      robot.jeu.pouvoirs.combat.jauge.part = 1
      robot.jouer(1)
      expect(robot.jeu.presser('finisher')).toBe(true)
      expect(SCENES[avec]).toContain(robot.jeu.pouvoirs.combat.jauge.scene!.partition)
    }
  })
})

describe('son coup de grâce', () => {
  it.each(TOUTES)('$nom se joue jusqu’au bout, des deux côtés, et l’achève', (une) => {
    const { partition } = une
    for (const miroir of [false, true]) {
      const robot = prete(face([[3]]), une, miroir)
      expect(robot.jeu.presser('finisher')).toBe(true)
      expect(robot.jeu.pouvoirs.combat.jauge.part).toBe(0)
      const vus = jouerLaScene(robot)
      expect(combien(vus, 'touché')).toBe(partition.chocs.filter(({ membre }) => membre).length)
      expect(combien(vus, 'explosion')).toBe(partition.eclats.length + partition.chocs.filter(({ ciel }) => ciel).length)
      expect(combien(vus, 'ralenti')).toBe(partition.ralentis?.length ?? 0)
      expect(combien(vus, 'coup de grâce')).toBe(1)
      expect(combien(vus, 'finisher fini')).toBe(1)
      expect(lui(robot).fini).toBe(true)
      // Elle finit debout, armée de l'autre côté, et reprend la main.
      expect(robot.corps.auSol).toBe(true)
      expect(robot.jeu.pouvoirs.combat.aGauche).toBe(!miroir)
      expect(robot.jeu.mouvement).toBe('course')
    }
  })

  it.each(TOUTES)('$nom est la même des deux côtés, en miroir', (une) => {
    const [d, g] = [false, true].map((miroir) => {
      const robot = prete(face([[3]]), une, miroir)
      const route: number[][] = []
      robot.jeu.presser('finisher')
      jouerLaScene(robot, () => route.push([robot.corps.x, robot.corps.y, robot.corps.z, lui(robot).x, lui(robot).y, lui(robot).z]))
      return route
    }) as [number[][], number[][]]
    expect(d.length).toBe(g.length)
    d.forEach(([x, y, z], i) => {
      expect(g[i]![0]).toBeCloseTo(-x!, 5)
      expect(g[i]![1]).toBeCloseTo(y!, 5)
      expect(g[i]![2]).toBeCloseTo(z!, 5)
    })
  })

  it.each(TOUTES)('$nom ne saute jamais d’une place à l’autre', (une) => {
    const robot = prete(face([[3]]), une)
    robot.jeu.presser('finisher')
    let avant: number[] | null = null
    let saut = 0
    jouerLaScene(robot, () => {
      const ici = [robot.corps.x, robot.corps.y, robot.corps.z]
      if (avant) saut = Math.max(saut, Math.hypot(...ici.map((n, i) => n - avant![i]!)))
      avant = ici
    })
    // Au plus vite, elle file à une cinquantaine de mètres par seconde.
    expect(saut * 120).toBeLessThan(55)
  })

  it('contre un mur ou au bord du vide, personne ne passe à travers ni ne tombe', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 4.5, largeur: 20, hauteur: 12, profondeur: 1, matiere: 'mur' }
    const toit: Element = { forme: 'boite', x: 0, y: 0, z: -6, largeur: 20, hauteur: 10, profondeur: 20, matiere: 'mur' }
    for (const une of TOUTES) {
      const acule = face([[3]], mur)
      const auBord = face([[3, 0, 10]], toit)
      auBord.corps.placer(0, 10, 0, 0)
      for (const robot of [acule, auBord]) {
        prete(robot, une)
        expect(robot.jeu.presser('finisher'), une.nom).toBe(true)
        jouerLaScene(robot, () => {
          if (robot === acule) for (const { z } of [robot.corps, lui(robot)]) expect(z, une.nom).toBeLessThan(4)
        })
        robot.jouer(0.5)
        expect(robot.corps.y, une.nom).toBeCloseTo(robot === acule ? 0 : 10)
      }
    }
  })

  it('sous un plafond bas, tout se tasse sans le traverser', () => {
    const plafond: Element = { forme: 'boite', x: 0, y: 3.2, z: 4, largeur: 40, hauteur: 1, profondeur: 40, matiere: 'mur' }
    for (const une of TOUTES) {
      const robot = prete(face([[3]], plafond), une)
      robot.jeu.presser('finisher')
      jouerLaScene(robot, () => {
        for (const { y } of [robot.corps, lui(robot)]) expect(y, une.nom).toBeLessThan(2.2)
      })
      expect(lui(robot).fini).toBe(true)
    }
  })

  it('emporte ceux qui sont autour, et pas les autres, sans compter pour d’autres coups de grâce', () => {
    const avecUnSouffle = TOUTES.filter(({ partition: { chocs } }) => chocs.some(({ souffle }) => souffle))
    expect(avecUnSouffle.length).toBeGreaterThan(0)
    for (const { partition, ...une } of avecUnSouffle) {
      // Là où il s'écrase.
      const { rayon } = partition.chocs.find(({ souffle }) => souffle)!.souffle!
      const la = 3 + partition.lui.sol.at(-1)![1][0]!
      const robot = prete(face([[3], [la, rayon * 0.6], [la, rayon + 2]]), une)
      robot.jeu.presser('finisher')
      const vus = jouerLaScene(robot)
      expect(lui(robot, 1).surSesPieds, une.nom).toBe(false)
      expect(lui(robot, 2).surSesPieds, une.nom).toBe(true)
      expect(combien(vus, 'coup de grâce'), une.nom).toBe(1)
      expect(combien(vus, 'mannequin heurté'), une.nom).toBe(1)
    }
  })

  it('quand elle file, elle renverse ceux qui sont sur leur route, et pas les autres', () => {
    const quiFilent = TOUTES.filter(({ partition: { balaie } }) => balaie)
    expect(quiFilent.length).toBeGreaterThan(0)
    for (const une of quiFilent) {
      const robot = prete(face([[3], [6, 0.3], [6, 12]]), une)
      robot.jeu.presser('finisher')
      jouerLaScene(robot)
      expect(lui(robot, 1).surSesPieds, une.nom).toBe(false)
      expect(lui(robot, 2).surSesPieds, une.nom).toBe(true)
    }
  })

  it('le marteau fauche tous ceux du cercle, loin d’elle et dans le sens où elle tourne', () => {
    for (const miroir of [false, true]) {
      const robot = prete(face([[3], [2.3, 1.7], [2.3, -1.7], [2.3, -4.5]]), celle('Marteau'), miroir)
      robot.jeu.presser('finisher')
      jouerLaScene(robot)
      const sens = miroir ? -1 : 1
      for (const [n, cote] of [[1, 1], [2, -1]] as const) {
        const { x, z, surSesPieds } = lui(robot, n)
        expect(surSesPieds).toBe(false)
        expect(x * cote).toBeGreaterThan(1.7)
        expect((2.3 - z) * cote * sens).toBeGreaterThan(0.5)
      }
      expect(lui(robot, 3).surSesPieds).toBe(true)
    }
  })

  it('à bout portant, tout part du côté où il s’envole', () => {
    const canons = TOUTES.filter(({ partition: { eclats } }) => eclats.some(({ genre }) => genre === 'canon'))
    expect(canons.length).toBeGreaterThan(0)
    for (const { nom, ...une } of canons) {
      const robot = prete(face([[3]]), une)
      robot.jeu.presser('finisher')
      const vus: Evenement[] = []
      robot.jusqua(() => vus.push(...robot.relever()) > 0 && lui(robot).fini, 6)
      const souffle = vus.find((vu) => vu.nom === 'explosion' && vu.genre === 'canon') as Extract<Evenement, { nom: 'explosion' }>
      const { x, z } = lui(robot)
      robot.jouer(0.4)
      const [ex, ez] = [lui(robot).x - x, lui(robot).z - z]
      // Une explosion la pousse, elle : il part à l'opposé.
      expect(-(ex * souffle.dx + ez * souffle.dz) / Math.hypot(ex, ez), nom).toBeGreaterThan(0.95)
    }
  })

  it('le sol et le ciel éclatent là où il est, et non sur elle', () => {
    let eclates = 0
    for (const { nom, ...une } of TOUTES) {
      const robot = prete(face([[3]]), une)
      robot.jeu.presser('finisher')
      robot.jusqua(() => {
        for (const vu of robot.relever()) {
          if (vu.nom !== 'explosion' || !['cratère', 'bouquet'].includes(vu.genre)) continue
          eclates++
          expect(Math.hypot(vu.ou!.x - lui(robot).x, vu.ou!.z - lui(robot).z), nom).toBeLessThan(0.3)
        }
        return robot.jeu.pouvoirs.combat.jauge.scene === null
      }, 6)
    }
    expect(eclates).toBeGreaterThan(1)
  })

  it('le feu d’artifice éclate en plein ciel, elle déjà retombée, puis il s’écrase', () => {
    const robot = prete(face([[3]]), celle("Feu d'artifice"))
    robot.jeu.presser('finisher')
    const vus: Evenement[] = []
    robot.jusqua(() => vus.push(...robot.relever()) > 0 && lui(robot).fini, 6)
    expect(vus.some((vu) => vu.nom === 'explosion' && vu.genre === 'bouquet')).toBe(true)
    expect(lui(robot).y).toBeGreaterThan(8)
    expect(robot.corps.auSol).toBe(true)
    robot.jouer(3)
    expect(lui(robot).y).toBeLessThan(1)
  })

  it('sans la place d’en faire une, une autre prend son tour', () => {
    const muret: Element = { forme: 'boite', x: 0, y: 0, z: 5, largeur: 20, hauteur: 0.8, profondeur: 1, matiere: 'mur' }
    // Le passage à tabac le pousse devant elle : contre ce muret, c'est la tornade, qui reste sur place.
    const robot = prete(face([[3]], muret))
    robot.jeu.presser('finisher')
    expect(robot.jeu.pouvoirs.combat.jauge.scene!.partition.nom).toBe('Tornade')
  })

  it('chacune a son tour', () => {
    const vues = SCENES.poings.map(() => {
      const robot = robots
      lui(robot).revenir()
      robot.corps.placer(0, 0, 0, 0)
      robot.jouer(0.3)
      robot.jeu.pouvoirs.combat.jauge.part = 1
      robot.jeu.presser('finisher')
      const { nom } = robot.jeu.pouvoirs.combat.jauge.scene!.partition
      jouerLaScene(robot)
      return nom
    })
    expect(new Set(vues).size).toBe(SCENES.poings.length)
  })
  const robots = face([[3]])

  it('demande une mèche au bout, et quelqu’un à portée', () => {
    const vide = face([[2]])
    expect(vide.jeu.presser('finisher')).toBe(false)
    expect(combien(vide.relever(), 'finisher refusé')).toBe(1)
    const loin = prete(face([[12]]))
    expect(loin.jeu.presser('finisher')).toBe(false)
    expect(loin.jeu.pouvoirs.combat.jauge.prete).toBe(true)
  })

  it('personne ne l’interrompt, et rien ne la touche', () => {
    for (const une of TOUTES) {
      const robot = prete(faceALaBande([[2], [2.5, 1.5], [2.5, -1.5]]), une)
      robot.reglages.adversaires.attaque = 0.2
      robot.jeu.adversaires.menace.reveiller(robot.jeu)
      robot.jouer(0.5)
      prete(robot, une)
      expect(robot.jeu.presser('finisher'), une.nom).toBe(true)
      const vus = jouerLaScene(robot, () => {
        for (const touche of ['glisse', 'propulsion', 'poings', 'saut'] as const) robot.jeu.presser(touche)
      })
      // Elle repart aussitôt après le choc qui l'achève, pas avant.
      const pendant = vus.slice(0, vus.findIndex(({ nom }) => nom === 'finisher fini')).map(({ nom }) => nom)
      for (const nom of ['attaque', 'esquive', 'saut', 'coup'] as const) expect(pendant, une.nom).not.toContain(nom)
      expect(combien(vus, 'finisher fini'), une.nom).toBe(1)
    }
  })

  it('part au milieu d’un coup, et arrête celui qui allait la frapper', () => {
    const robot = prete(faceALaBande([[1.4]]))
    robot.jeu.presser('poings')
    robot.jouer(0.08)
    attaquer(robot, 0.2)
    expect(robot.jeu.mouvement).toBe('coup')
    expect(robot.jeu.presser('finisher')).toBe(true)
    const vus = jouerLaScene(robot)
    expect(combien(vus, 'attaque')).toBe(0)
    expect(lui(robot).fini).toBe(true)
  })

  it('part aussi sur celui qui est par terre', () => {
    const robot = prete(face([[2]]))
    lui(robot).recevoir({ genre: 'fauche', pousse: 1, releve: true }, 0, 1, 0, 1)
    robot.jouer(0.8)
    expect(lui(robot).etat).toBe('écrasé')
    expect(robot.jeu.presser('finisher')).toBe(true)
    jouerLaScene(robot)
    expect(lui(robot).fini).toBe(true)
  })
})

describe('triangle et rond ensemble', () => {
  afterEach(() => vi.unstubAllGlobals())
  const brancher = (...enfonces: number[]): void => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ value: +enfonces.includes(i), pressed: enfonces.includes(i), touched: false }))
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }] })
  }
  /** Le premier bouton, puis l'autre tant d'images après. */
  function presser(premier: number, second: number, images: number, peut = true): string[] {
    const faites: string[] = []
    const manette = prendre((action) => {
      faites.push(action)
      return action !== 'finisher' || peut
    })
    brancher(premier)
    for (let i = 0; i < images; i++) manette.lire(1 / 60)
    brancher(premier, second)
    manette.lire(1 / 60)
    manette.lire(1 / 60)
    return faites
  }

  it('font un coup de grâce, dans les deux sens et au même instant', () => {
    expect(presser(3, 1, 4)).toEqual(['pieds', 'finisher'])
    expect(presser(1, 3, 4)).toEqual(['glisse', 'finisher'])
    expect(presser(3, 1, 0)).toContain('finisher')
  })

  it('l’un bien après l’autre, ou sans coup de grâce possible, chacun garde son rôle', () => {
    expect(presser(3, 1, 15)).toEqual(['pieds', 'glisse'])
    expect(presser(3, 1, 4, false)).toEqual(['pieds', 'finisher', 'glisse'])
  })
})

/** Tout ce que dit une partition tient ensemble. */
describe('leurs partitions', () => {
  const croissant = (moments: readonly number[]): boolean => moments.every((quand, i) => i === 0 || quand >= moments[i - 1]!)

  it.each(TOUTES)('$nom', ({ partition }) => {
    const { moi, lui: role, chocs, eclats, ralentis = [], libre, duree }: Partition = partition
    for (const suite of [moi.sol, moi.haut, moi.cap, moi.autour, role.sol, role.haut, role.cap, role.autour, role.bascule]) if (suite) expect(croissant(suite.map(([quand]) => quand))).toBe(true)
    expect(croissant(role.gestes.map(([quand]) => quand))).toBe(true)
    expect(croissant(chocs.map(({ quand }) => quand))).toBe(true)
    expect(croissant(eclats.map(({ quand }) => quand))).toBe(true)
    expect(chocs[0]!.quand).toBe(0)
    expect(role.gestes[0]![0]).toBe(0)
    const dernier = chocs.at(-1)!.quand
    for (const [quand] of ralentis) expect(quand).toBeLessThan(dernier)
    expect(libre).toBeGreaterThan(dernier)
    expect(duree).toBeGreaterThanOrEqual(libre)
    // Elle retombe par terre avant qu'on puisse repartir.
    if (moi.haut) expect(moi.haut.at(-1)![1][0]).toBe(0)
  })
})
