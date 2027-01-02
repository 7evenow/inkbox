import { describe, expect, it } from 'vitest'
import type { Coup } from '../../src/persos/deuxieme/simulation/combat/coups'
import { DU_MUR, EN_CHARGEANT, EN_GLISSANT, EN_TOMBANT } from '../../src/persos/deuxieme/simulation/combat/coups-elances'
import { VA_LE_CHERCHER } from '../../src/persos/deuxieme/simulation/combat/coups-en-l-air'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Element } from '../../src/ville/elements'
import { face, faceALaBande, lui, marteler } from './face-a-face'
import type { Robot } from './robots'

const LES_DEUX = [['poings'], ['pieds']] as const
type Touche = (typeof LES_DEUX)[number][0]
const MUR: Element = { forme: 'boite', x: 0, y: 0, z: 16, largeur: 30, hauteur: 14, profondeur: 2, matiere: 'mur' }

/** Elle tombe, de cette hauteur. */
function tomber(robot: Robot, hauteur = 5): Robot {
  robot.corps.placer(0, hauteur, 0, 0)
  robot.corps.quitterLeSol()
  return robot.jouer(0.03)
}

/** Elle court droit devant, et esquive vers l’avant. */
function glisser(robot: Robot): Robot {
  const { jeu, corps } = robot
  corps.filer(0, 11)
  jeu.diriger(0, 1)
  robot.jouer(0.3)
  jeu.presser('glisse')
  robot.jusqua(() => jeu.mouvement === 'esquive libre', 0.3)
  return robot
}

/** Elle charge droit devant, à toute vitesse. */
function charger(robot: Robot, jusque = 10): Robot {
  const { jeu, corps } = robot
  jeu.diriger(0, 1)
  jeu.garder('charge', true)
  robot.jusqua(() => corps.z > jusque, 3)
  expect(jeu.mouvement).toBe('charge')
  return robot
}

/** Elle charge jusqu'en haut d'un mur. */
function grimper(robot: Robot): Robot {
  const { jeu } = robot
  charger(robot)
  robot.jusqua(() => jeu.mouvement === 'charge murale', 2)
  jeu.regarder(Math.PI, -0.2)
  return robot.jouer(0.2)
}

/** Presse une fois, et joue jusqu'à ce que `fini` soit vrai. Rend ce qui est arrivé, et en combien de temps. */
function lancer(robot: Robot, touche: Touche, fini: (evenements: readonly Evenement[]) => boolean, delai = 1.2): { evenements: Evenement[]; temps: number } {
  const evenements: Evenement[] = []
  robot.relever()
  robot.jeu.presser(touche)
  const temps = robot.jusqua(() => {
    evenements.push(...robot.relever())
    return fini(evenements)
  }, delai)
  return { evenements, temps }
}

const LE_SOL_SAUTE = { poings: 'fracas', pieds: 'talon' } as const
const aSaute = (touche: Touche) => (evenements: readonly Evenement[]) => evenements.some((un) => un.nom === 'explosion' && un.genre === LE_SOL_SAUTE[touche])
const aTouche = (coup: Coup) => (evenements: readonly Evenement[]) => evenements.some((un) => un.nom === 'touché' && !un.leger && un.coup.nom === coup.nom)
const debout = ({ jeu }: Robot) => jeu.adversaires.mannequins.map(({ surSesPieds }) => surSesPieds)

describe.each([
  ['quand elle tombe', EN_TOMBANT, () => tomber(face([[3]]))],
  ['depuis un mur', DU_MUR, () => grimper(face([[8, 2]], MUR))],
  ['quand elle esquive vers l’avant', EN_GLISSANT, () => glisser(face([[9]]))],
  ['quand elle charge', EN_CHARGEANT, () => charger(face([[17]]))],
] as const)('%s', (_, coups, partir) => {
  it.each(LES_DEUX)('avec les %s, son élan lui donne un coup à part, que rien n’arrête', (touche) => {
    const robot = partir()
    const { jeu, corps } = robot
    lui(robot).seCouvrir()
    const { evenements, temps } = lancer(robot, touche, aTouche(coups[touche]))
    expect(temps).toBeLessThan(0.75)
    expect(evenements.some(({ nom }) => nom === 'explosion')).toBe(true)
    robot.jouer(0.2)
    expect([...evenements, ...robot.relever()].filter((un) => un.nom === 'touché' && un.pare)).toEqual([])
    expect(lui(robot).surSesPieds).toBe(false)
    jeu.garder('charge', false)
    jeu.diriger(0, 0)
    robot.jusqua(() => jeu.mouvement === 'course', 1.6)
    expect(corps.auSol).toBe(true)
  })

  it.each(LES_DEUX)('avec les %s, gardés ou non, il part aussi vite', (touche) => {
    const robot = partir()
    robot.jeu.garder(touche, true)
    expect(lancer(robot, touche, aTouche(coups[touche])).temps).toBeCloseTo(lancer(partir(), touche, aTouche(coups[touche])).temps, 1)
  })
})

describe('en tombant', () => {
  it.each(LES_DEUX)('avec les %s, fait voler tous ceux qui sont autour, et ils se relèvent', (touche) => {
    const robot = tomber(faceALaBande([[3], [4.4, 1.6], [2.4, -1.8], [14]]))
    lancer(robot, touche, aSaute(touche))
    expect(robot.corps.auSol).toBe(true)
    robot.pas()
    expect(debout(robot)).toEqual([false, false, false, true])
    robot.jouer(5)
    expect(debout(robot)).toEqual([true, true, true, true])
  })

  it.each(LES_DEUX)('de très haut, avec les %s, les achève tous', (touche) => {
    const robot = tomber(face([[3], [4.4, 1.6]]), 16)
    lancer(robot, touche, aSaute(touche))
    expect(robot.jeu.adversaires.mannequins.map(({ vaincu }) => vaincu)).toEqual([true, true])
  })

  it.each(LES_DEUX)('sans personne, avec les %s, frappe le sol devant elle, et repart', (touche) => {
    const robot = tomber(face([]), 6)
    const { jeu, corps } = robot
    corps.filer(0, 8)
    lancer(robot, touche, aSaute(touche))
    expect(corps.auSol).toBe(true)
    expect(corps.z).toBeGreaterThan(0.8)
    jeu.diriger(0, 1)
    robot.jusqua(() => jeu.mouvement === 'course', 0.8)
  })

  it('trop bas, ou face à quelqu’un en l’air, frappe comme d’habitude', () => {
    const [bas] = marteler(tomber(face([[2]]), 1.4), ['poings'], 1)
    expect(bas!.coup.coup.elance).toBeUndefined()
    const robot = face([[1.4]])
    lui(robot).suspendre(3, 1)
    robot.jouer(0.1)
    const [haut] = marteler(tomber(robot, 3.4), ['poings'], 1)
    expect(haut!.coup.coup.elance).toBeUndefined()
  })
})

it.each(LES_DEUX)('sur un mur, avec les %s, elle s’y ramasse, et ne le quitte que quand il explose', (touche) => {
  const robot = grimper(face([[8, 2]], MUR))
  const { corps } = robot
  const z = corps.z
  lancer(robot, touche, (vus) => vus.some(({ nom }) => nom === 'explosion'))
  expect(z - corps.z).toBeLessThan(0.5)
  robot.jouer(0.06)
  expect(Math.hypot(corps.vitesse, corps.vy)).toBeGreaterThan(18)
})

describe('en glissant', () => {
  it('lui passe entre les jambes, l’envoie en l’air, et l’y rejoint dans la foulée', () => {
    const robot = glisser(face([[9]]))
    const vus = marteler(robot, ['poings'], 2)
    expect(vus.map(({ coup }) => coup.coup.nom)).toEqual([EN_GLISSANT.poings.nom, VA_LE_CHERCHER.poings.nom])
    expect(vus[1]!.temps).toBeLessThan(0.75)
  })

  it('ressort dans son dos, et lui fait face', () => {
    const robot = glisser(face([[9]]))
    lancer(robot, 'poings', aTouche(EN_GLISSANT.poings))
    robot.jouer(0.4)
    expect(robot.corps.z).toBeGreaterThan(9.8)
    expect(Math.cos(robot.corps.cap)).toBeLessThan(-0.9)
  })

  it('les deux pieds devant, renverse tous ceux qui sont sur sa route', () => {
    const robot = glisser(face([[9], [10.8, 0.5], [12, -0.4], [12, 4]]))
    lancer(robot, 'pieds', aTouche(EN_GLISSANT.pieds))
    robot.jouer(0.5)
    expect(debout(robot)).toEqual([false, false, false, true])
  })
})

describe('en chargeant', () => {
  it('le bras tendu, le fauche en passant à côté de lui, sans s’arrêter', () => {
    const robot = charger(face([[17], [19.2, 0.2]]))
    lancer(robot, 'poings', aTouche(EN_CHARGEANT.poings))
    robot.jouer(0.14)
    expect(robot.corps.vitesse).toBeGreaterThan(8)
    robot.jouer(0.25)
    expect(robot.corps.z).toBeGreaterThan(18.5)
    expect(debout(robot)).toEqual([false, false])
  })

  it('les deux pieds devant, glisse debout sur lui, et fait voler ceux qui sont sur sa route', () => {
    const robot = charger(face([[17], [20, 0.5], [21.5, -0.5]]))
    const { corps } = robot
    lancer(robot, 'pieds', aTouche(EN_CHARGEANT.pieds))
    robot.jouer(0.25)
    const depuis = lui(robot).z
    robot.jouer(0.2, () => {
      expect(corps.y - lui(robot).y).toBeCloseTo(0.24, 1)
      expect(Math.hypot(corps.x - lui(robot).x, corps.z - lui(robot).z)).toBeLessThan(0.3)
    })
    expect(lui(robot).z).toBeGreaterThan(depuis + 1)
    robot.jouer(0.3)
    expect(lui(robot).z).toBeGreaterThan(21)
    expect(debout(robot)).toEqual([false, false, false])
  })

  it('sur un toit, ne le suit pas dans le vide', () => {
    const TOIT: Element = { forme: 'boite', x: 0, y: 0, z: 0, largeur: 30, hauteur: 6, profondeur: 40, matiere: 'mur' }
    const robot = face([[17, 0, 6]], TOIT)
    const { corps, jeu } = robot
    corps.placer(0, 6, 0, 0)
    charger(robot)
    lancer(robot, 'pieds', aTouche(EN_CHARGEANT.pieds))
    jeu.garder('charge', false)
    jeu.diriger(0, 0)
    robot.jusqua(() => jeu.mouvement === 'course', 2)
    expect(corps.y).toBeCloseTo(6, 1)
    expect(corps.z).toBeLessThan(20.2)
  })
})
