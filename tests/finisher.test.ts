import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Action } from '../src/commandes/commandes'
import { Manette } from '../src/commandes/manette'
import { SCENES } from '../src/persos/premier/simulation/combat/finisher'
import type { Forme } from '../src/persos/premier/simulation/combat/formes'
import { lire } from '../src/persos/premier/simulation/combat/partition'
import type { Element } from '../src/ville/elements'
import { armer, calme, face, seul, taper } from './combattre'
import type { Robot } from './robots'

/** Joue jusqu'à la fin de la scène, et rend les noms des coups et des événements. */
function jouerLaScene(robot: Robot): { coups: string[]; noms: string[] } {
  const vus = [...robot.relever()]
  robot.jusqua(() => {
    vus.push(...robot.relever())
    return robot.jeu.pouvoirs.combat.finisher.scene === null
  }, 6)
  robot.jouer(1)
  vus.push(...robot.relever())
  return { coups: vus.flatMap((vu) => (vu.nom === 'coup' ? [vu.coup] : [])), noms: vus.map(({ nom }) => nom) }
}

const pret = (robot: Robot, avec: Forme = 'normale'): Robot => {
  Object.assign(robot.jeu.pouvoirs.combat.finisher, { barre: 1, avec })
  if (avec !== 'normale') robot.jeu.pouvoirs.combat.formes.arme = avec
  return robot
}

describe('la barre de finisher', () => {
  it('monte à chaque coup qui touche, pas dans le vide', () => {
    const seul = calme([])
    taper(seul, 3)
    expect(seul.jeu.pouvoirs.combat.finisher.barre).toBe(0)
    const robot = calme([[2]])
    taper(robot, 3)
    expect(robot.jeu.pouvoirs.combat.finisher.barre).toBeCloseTo(3 / robot.jeu.pouvoirs.reglages.combat.finisher)
  })

  it('se remplit en se battant, et le dit une seule fois', () => {
    const robot = calme([[2], [3, 1], [3, -1]])
    robot.jeu.pouvoirs.reglages.combat.finisher = 6
    let prets = 0
    for (let i = 0; i < 120; i++) {
      robot.jeu.presser('frappe')
      robot.jouer(0.05)
      prets += robot.relever().filter(({ nom }) => nom === 'finisher prêt').length
    }
    expect(robot.jeu.pouvoirs.combat.finisher.pret).toBe(true)
    expect(prets).toBe(1)
  })

  it('à 0, elle ne se remplit jamais', () => {
    const robot = calme([[2]])
    robot.jeu.pouvoirs.reglages.combat.finisher = 0
    taper(robot, 3)
    expect(robot.jeu.pouvoirs.combat.finisher.barre).toBe(0)
  })
})

describe('le finisher', () => {
  it('joue chaque scène jusqu’au bout, et l’achève, avec chaque arme', () => {
    for (const forme of ['normale', 'lame', 'tentacules'] satisfies Forme[]) {
      const robot = calme([[3]])
      if (forme !== 'normale') armer(robot, forme)
      for (const scene of SCENES[forme]) {
        const lui = robot.jeu.adversaires.mannequins[0]!
        lui.revenir()
        robot.corps.placer(0, 0, 0, 0)
        robot.jouer(0.3)
        robot.relever()
        pret(robot, forme)
        expect(robot.jeu.presser('finisher'), forme).toBe(true)
        const { coups, noms } = jouerLaScene(robot)
        expect(coups.length, scene.nom).toBeGreaterThan(0)
        expect(noms.filter((nom) => nom === 'touché'), scene.nom).toHaveLength(scene.contacts.length)
        expect(noms.filter((nom) => nom === 'coup de grâce'), coups.join()).toHaveLength(1)
        expect(noms.filter((nom) => nom === 'finisher fini')).toHaveLength(1)
        expect(lui.fini, coups.join()).toBe(true)
        expect(robot.jeu.pouvoirs.combat.finisher.barre).toBe(0)
      }
    }
  })

  it('contre un mur ou au bord du vide, personne ne passe à travers ni ne tombe', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 4.5, largeur: 20, hauteur: 12, profondeur: 1, matiere: 'mur' }
    const toit: Element = { forme: 'boite', x: 0, y: 0, z: -6, largeur: 20, hauteur: 10, profondeur: 20, matiere: 'mur' }
    for (const forme of ['normale', 'lame', 'tentacules'] satisfies Forme[]) {
      SCENES[forme].forEach((scene, n) => {
        const acule = calme([[3]], mur)
        const auBord = calme([[3]], toit)
        auBord.corps.placer(0, 10, 0, 0)
        Object.assign(seul(auBord), { y: 10 })
        for (const robot of [acule, auBord]) {
          pret(robot, forme)
          Object.assign(robot.jeu.pouvoirs.combat.finisher, { tour: { normale: n, lame: n, tentacules: n } })
          expect(robot.jeu.presser('finisher'), scene.nom).toBe(true)
          robot.jusqua(() => {
            if (robot === acule) for (const { z } of [robot.corps, seul(robot)]) expect(z, scene.nom).toBeLessThan(4)
            return robot.jeu.pouvoirs.combat.finisher.duo === null
          }, 6)
          robot.jouer(0.5)
          expect(robot.corps.y, scene.nom).toBeCloseTo(robot === acule ? 0 : 10)
        }
      })
    }
  })

  it('quand il court, il bouscule ceux qui sont sur son chemin, et pas les autres', () => {
    for (const forme of ['normale', 'lame', 'tentacules'] satisfies Forme[]) {
      SCENES[forme].forEach(({ nom, fonce, moi }, n) => {
        if (!fonce) return
        const robot = pret(calme([[3], [5.5, 0.3], [5.5, 12]]), forme)
        const [, surSonChemin, ailleurs] = robot.jeu.adversaires.mannequins
        Object.assign(robot.jeu.pouvoirs.combat.finisher, { tour: { normale: n, lame: n, tentacules: n } })
        expect(robot.jeu.presser('finisher'), nom).toBe(true)
        robot.jusqua(() => (robot.jeu.pouvoirs.combat.finisher.duo?.temps ?? Infinity) >= fonce[1], 6)
        expect(robot.corps.z, nom).toBeCloseTo(3 + lire(moi.sol, fonce[1])[0]!, 0)
        expect(surSonChemin!.surSesPieds, nom).toBe(false)
        expect(Math.abs(surSonChemin!.x), nom).toBeGreaterThan(0.5)
        expect(ailleurs!.surSesPieds, nom).toBe(true)
      })
    }
  })

  it('sans la place de courir, une autre scène prend le tour de celle-là', () => {
    const muret: Element = { forme: 'boite', x: 0, y: 0, z: 10, largeur: 20, hauteur: 0.8, profondeur: 1, matiere: 'mur' }
    for (const forme of ['normale', 'lame'] satisfies Forme[]) {
      const court = SCENES[forme].findIndex(({ fonce }) => fonce)
      const suivante = (court + 1) % SCENES[forme].length
      for (const [robot, attendue] of [[calme([[3]]), court], [calme([[3]], muret), suivante]] as const) {
        pret(robot, forme)
        Object.assign(robot.jeu.pouvoirs.combat.finisher, { tour: { normale: court, lame: court, tentacules: 0 } })
        expect(robot.jeu.presser('finisher')).toBe(true)
        expect(robot.jeu.pouvoirs.combat.finisher.duo!.partition.nom).toBe(SCENES[forme][attendue]!.nom)
      }
    }
  })

  it('déchiré en deux, chaque moitié s’écrase de son côté, puis il revient entier', () => {
    const robot = pret(calme([[3]]), 'tentacules')
    const lui = seul(robot)
    const laquelle = SCENES.tentacules.findIndex(({ dechire }) => dechire)
    Object.assign(robot.jeu.pouvoirs.combat.finisher, { tour: { normale: 0, lame: 0, tentacules: laquelle } })
    expect(robot.jeu.presser('finisher')).toBe(true)
    const { noms } = jouerLaScene(robot)
    expect(noms.filter((nom) => nom === 'mannequin déchiré')).toHaveLength(1)
    expect(noms.filter((nom) => nom === 'mannequin écrasé')).toHaveLength(2)
    expect(lui.etat).toBe('défait')
    // Le perso est au milieu.
    expect(lui.x - robot.corps.x).toBeGreaterThan(1.5)
    expect(robot.corps.x - lui.jambes!.x).toBeGreaterThan(1.5)
    robot.jusqua(() => lui.etat === 'garde', 10)
    expect(lui).toMatchObject({ jambes: null, enPlace: false, etire: 1, penche: 0, roulis: 0 })
  })

  it('demande une barre pleine, et quelqu’un à portée', () => {
    const vide = calme([[2]])
    expect(vide.jeu.presser('finisher')).toBe(false)
    expect(vide.relever().some(({ nom }) => nom === 'finisher refusé')).toBe(true)
    const loin = pret(calme([[12]]))
    expect(loin.jeu.presser('finisher')).toBe(false)
    expect(loin.jeu.pouvoirs.combat.finisher.pret).toBe(true)
  })

  it('personne ne l’interrompt, et rien ne le touche', () => {
    const robot = pret(face([[2], [2.5, 1.5], [2.5, -1.5]]))
    robot.reglages.adversaires.attaque = 0.2
    robot.jeu.adversaires.menace.reveiller(robot.jeu)
    robot.jouer(0.5)
    robot.relever()
    expect(robot.jeu.presser('finisher')).toBe(true)
    const vus: string[] = []
    robot.jusqua(() => {
      robot.jeu.presser('glisse')
      robot.jeu.presser('dash')
      robot.jeu.presser('saut')
      vus.push(...robot.relever().map(({ nom }) => nom))
      return robot.jeu.pouvoirs.combat.finisher.scene === null
    }, 6)
    // Il saute aussitôt après le coup qui achève, pas avant.
    for (const nom of ['attaque', 'menace', 'esquive', 'dash', 'saut']) expect(vus.slice(0, vus.indexOf('finisher fini'))).not.toContain(nom)
    expect(vus.filter((nom) => nom === 'finisher fini')).toHaveLength(1)
  })

  it('part aussi sur celui qu’un contre vient de coucher', () => {
    const robot = pret(calme([[2]]))
    const lui = robot.jeu.adversaires.mannequins[0]!
    lui.recevoir({ genre: 'fauche', pousse: 1, releve: true }, 0, 1, 0, 1)
    robot.jouer(0.8)
    expect(lui.etat).toBe('écrasé')
    expect(robot.jeu.presser('finisher')).toBe(true)
    jouerLaScene(robot)
    expect(lui.fini).toBe(true)
  })
})

describe('triangle et rond ensemble', () => {
  afterEach(() => vi.unstubAllGlobals())
  const brancher = (...enfonces: number[]): void => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ value: +enfonces.includes(i), pressed: enfonces.includes(i), touched: false }))
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }] })
  }
  /** Le premier bouton, puis l'autre tant d'images après. */
  function presser(premier: number, second: number, images: number, peut = true): Action[] {
    const faites: Action[] = []
    const manette = new Manette((action) => {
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

  it('font un finisher, dans les deux sens et au même instant', () => {
    expect(presser(3, 1, 4)).toEqual(['arme', 'finisher'])
    expect(presser(1, 3, 4)).toEqual(['glisse', 'finisher'])
    expect(presser(3, 1, 0)).toContain('finisher')
  })

  it('l’un bien après l’autre, chacun garde son rôle', () => {
    expect(presser(3, 1, 15)).toEqual(['arme', 'glisse'])
  })

  it('sans finisher possible, le second garde son rôle', () => {
    expect(presser(3, 1, 4, false)).toEqual(['arme', 'finisher', 'glisse'])
  })
})
