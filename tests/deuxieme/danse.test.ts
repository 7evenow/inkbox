import { describe, expect, it } from 'vitest'
import { DANSES, debout } from '../../src/persos/deuxieme/simulation/combat/danses'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import { PAS } from '../../src/simulation/horloge'
import { faceALaBande } from './face-a-face'
import type { Robot } from './robots'

type Tir = Extract<Evenement, { nom: 'tir' }>
const pret = (places: Parameters<typeof faceALaBande>[0]): Robot => {
  const robot = faceALaBande(places)
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  for (const lui of robot.jeu.adversaires.mannequins) lui.vie = 11
  return robot
}
/** Presse Triangle toutes les `chaque` secondes, `combien` fois, puis attend. Rend ce qu'elle a joué. */
function tapoter(robot: Robot, combien: number, chaque = 0.36, apres = 2): { gestes: string[]; tirs: Tir[]; eclats: Extract<Evenement, { nom: 'tir éclate' }>[] } {
  const { jeu } = robot
  const vu = { gestes: [] as string[], tirs: [] as Tir[], eclats: [] as Extract<Evenement, { nom: 'tir éclate' }>[] }
  let dans = 0
  let restent = combien
  for (let t = 0; t < combien * chaque + apres; t += PAS) {
    if (restent > 0 && (dans -= PAS) <= 0) {
      jeu.presser('pieds')
      jeu.garder('pieds', false)
      dans = chaque
      restent--
    }
    robot.jouer(PAS)
    const { pas } = jeu.pouvoirs.tirs
    const geste = pas && (pas.sort ? pas.tir.sortie!.nom : pas.tir.nom)
    if (geste && vu.gestes.at(-1) !== geste) vu.gestes.push(geste)
    for (const evenement of robot.relever()) {
      if (evenement.nom === 'tir') vu.tirs.push(evenement)
      if (evenement.nom === 'tir éclate') vu.eclats.push(evenement)
    }
  }
  return vu
}

it.each([1, 2, 3, 4])('Triangle quatre fois à l’arrêt : le combo %i en entier, et seul le dernier est gros', (lequel) => {
  const robot = pret([[9]])
  robot.jeu.pouvoirs.reglages.combat.lequelTir = lequel
  const { gestes, tirs, eclats } = tapoter(robot, 4)
  expect(gestes).toEqual(DANSES[lequel - 1]!.map(({ nom }) => nom))
  expect(tirs.map(({ gros }) => gros)).toEqual([false, false, false, true])
  expect(eclats.every(({ touche }) => touche)).toBe(true)
  expect(robot.jeu.mouvement).toBe('course')
})

it('marteler Triangle ne va pas plus vite que de l’appuyer en rythme', () => {
  const quand = (chaque: number): number => {
    const robot = pret([[9]])
    robot.jeu.pouvoirs.reglages.combat.lequelTir = 1
    let dans = 0
    for (let t = 0; t < 4; t += PAS) {
      if ((dans -= PAS) <= 0) {
        robot.jeu.presser('pieds')
        robot.jeu.garder('pieds', false)
        dans = chaque
      }
      robot.jouer(PAS)
      if (robot.relever().some((vu) => vu.nom === 'tir' && vu.gros)) return t
    }
    return Infinity
  }
  expect(quand(0.05)).toBeGreaterThan(1.5)
  expect(Math.abs(quand(0.05) - quand(0.3))).toBeLessThan(0.15)
})

it('s’arrête où il veut : elle revient toujours sur ses pieds, et la suite repart debout', () => {
  for (const lequel of [1, 2, 3, 4]) {
    for (const combien of [1, 2, 3]) {
      const robot = pret([[9]])
      robot.jeu.pouvoirs.reglages.combat.lequelTir = lequel
      const { gestes } = tapoter(robot, combien, 0.36, combien === 3 ? 1 : 0.8)
      const { sortie } = DANSES[lequel - 1]![combien - 1]!
      expect(gestes.at(-1)).toBe(sortie?.nom ?? DANSES[lequel - 1]![combien - 1]!.nom)
      expect(robot.jeu.mouvement, `${lequel} ${combien}`).toBe('course')
      // Le suivant compte encore pour la suite, et part d'une pose debout.
      const suite = tapoter(robot, 1)
      expect(suite.tirs).toHaveLength(1)
      expect(suite.tirs[0]!.gros).toBe(combien === 3)
      expect(DANSES.some((une) => une[combien]!.nom === suite.gestes[0] && debout(une, combien)), suite.gestes[0]).toBe(true)
    }
  }
})

it('ne redonne jamais le même combo deux fois de suite', () => {
  const robot = pret([[12]])
  const premiers: string[] = []
  for (let i = 0; i < 12; i++) premiers.push(tapoter(robot, 4, 0.42, 1.6).gestes[0]!)
  for (let i = 1; i < premiers.length; i++) expect(premiers[i]).not.toBe(premiers[i - 1])
  expect(new Set(premiers).size).toBe(4)
})

it('en courant, trois tirs ne l’arrêtent pas, et le dernier l’arrête', () => {
  const robot = pret([[32]])
  robot.jeu.diriger(1, 0)
  robot.jouer(0.6)
  const { gestes, tirs } = tapoter(robot, 4, 0.3, 1)
  expect(gestes).toHaveLength(1)
  expect(DANSES.map((une) => une[3]!.nom)).toContain(gestes[0])
  expect(tirs.map(({ gros }) => gros)).toEqual([false, false, false, true])
})

it('Carré, Carré, Triangle : le coup compte pour le premier tir, et les trois autres le tiennent en l’air', () => {
  const robot = pret([[1.6], [30, 12]])
  const { jeu } = robot
  const lui = jeu.adversaires.mannequins[0]!
  let coups = 0
  let attend = 0
  let presses = 0
  const tirs: Tir[] = []
  const etats: string[] = []
  for (let t = 0; t < 4; t += PAS) {
    attend -= PAS
    if (attend <= 0 && (presses === coups || (coups === 3 && presses < 6))) {
      const touche = presses++ < 2 ? 'poings' : 'pieds'
      jeu.presser(touche)
      jeu.garder(touche, false)
      attend = presses < 3 ? 0.22 : 0.42
    }
    robot.jouer(PAS)
    for (const evenement of robot.relever()) {
      if (evenement.nom === 'touché' && !evenement.leger) coups++
      if (evenement.nom === 'tir') tirs.push(evenement)
      if (evenement.nom === 'tir éclate' && evenement.touche) etats.push(lui.etat)
    }
  }
  expect(coups).toBe(3)
  expect(tirs.map(({ gros }) => gros)).toEqual([false, false, true])
  expect(etats.slice(0, 2)).toEqual(['suspendu', 'suspendu'])
  expect(etats[2]).toBe('projeté')
})

it('gardé au milieu du combo : la grosse, et plus elle a placé de tirs, plus elle souffle loin', () => {
  const rayons = [0, 1, 2, 3].map((avant) => {
    const robot = pret([[14]])
    robot.jeu.pouvoirs.reglages.combat.lequelTir = 2
    if (avant > 0) tapoter(robot, avant, 0.36, 0.1)
    robot.jeu.presser('pieds')
    robot.jeu.garder('pieds', true)
    robot.jouer(1.6)
    robot.jeu.garder('pieds', false)
    robot.jouer(1.2)
    const gros = robot.relever().filter((vu) => vu.nom === 'tir éclate').filter(({ gros }) => gros)
    expect(gros).toHaveLength(1)
    return gros[0]!.rayon
  })
  for (let i = 1; i < 4; i++) expect(rayons[i]).toBeGreaterThan(rayons[i - 1]! + 0.5)
})

it('un appui un peu en retard relance quand même la suite', () => {
  const robot = pret([[9]])
  robot.jeu.pouvoirs.reglages.combat.lequelTir = 3
  const { gestes, tirs } = tapoter(robot, 4, 0.5)
  expect(gestes.filter((nom) => !nom.endsWith('sortie'))).toEqual(DANSES[2]!.map(({ nom }) => nom))
  expect(tirs.at(-1)!.gros).toBe(true)
})

describe('Triangle gardé : elle tourne, et c’est un pied qui tire', () => {
  /** Ce qu'elle joue, image après image, et quand la grosse part après qu'il a lâché. */
  const garder = (lequel: number, avant: number, tient = 1): { gestes: string[]; lache: number; robot: ReturnType<typeof pret> } => {
    const robot = pret([[14]])
    robot.jeu.pouvoirs.reglages.combat.lequelTir = lequel
    if (avant > 0) tapoter(robot, avant, 0.36, lequel === 4 && avant === 3 ? 0.1 : -0.2)
    robot.relever()
    robot.jeu.presser('pieds')
    robot.jeu.garder('pieds', true)
    const gestes: string[] = []
    let lache = Infinity
    for (let t = 0; t < tient + 1.6; t += PAS) {
      if (t >= tient) robot.jeu.garder('pieds', false)
      robot.jouer(PAS)
      const danse = robot.jeu.pouvoirs.tirs.visee?.danse
      const nom = danse && danse.charge[danse.etape].nom
      if (nom && nom !== gestes.at(-1)) gestes.push(nom)
      if (robot.relever().some((vu) => vu.nom === 'tir' && vu.gros)) lache = Math.min(lache, t - tient)
    }
    return { gestes, lache, robot }
  }

  it('de n’importe quel tir, elle part de la pose où elle est : debout, sur les mains ou en l’air', () => {
    for (const [lequel, avant, entree, genre] of [
      [1, 0, 'Charge garde', 'debout gauche'], [1, 1, 'Danse direct charge', 'debout droite'], [1, 2, 'Danse demi-lune charge', 'debout droite'], [1, 3, 'Danse appui charge', 'mains droite'],
      [2, 1, 'Toupie revers charge', 'debout gauche'], [2, 2, 'Toupie fouette charge', 'debout gauche'], [2, 3, 'Toupie talon charge', 'debout gauche'],
      [3, 1, 'Mains paumes charge', 'debout gauche'], [3, 2, 'Mains renverse charge', 'mains gauche'], [3, 3, 'Mains ciseaux charge', 'mains gauche'],
      [4, 1, 'Envol genou charge', 'air'], [4, 2, 'Envol tonneau charge', 'air'], [4, 3, 'Envol salto charge', 'air'],
    ] as const) {
      const { gestes, robot } = garder(lequel, avant)
      expect(gestes, `${lequel} ${avant}`).toEqual([entree, `Charge ${genre} tour`, `Charge ${genre} tir`])
      expect(robot.jeu.mouvement).toBe('course')
    }
  })

  it('lâchée, la grosse part vite, et même à peine gardée', () => {
    for (const tient of [0.8, 0.9, 1, 1.1, 1.5]) expect(garder(2, 1, tient).lache).toBeLessThan(0.4)
    const { gestes, lache } = garder(2, 0, 0.25)
    expect(gestes).toEqual(['Charge garde', 'Charge debout gauche tir'])
    expect(lache).toBeLessThan(0.55)
  })

  it('une esquive ou un saut l’annule, et rien ne part', () => {
    const robot = pret([[14]])
    robot.jeu.presser('pieds')
    robot.jeu.garder('pieds', true)
    robot.jouer(0.8)
    expect(robot.jeu.mouvement).toBe('tir')
    robot.relever()
    robot.jeu.presser('saut')
    robot.jeu.garder('saut', false)
    robot.jouer(0.1)
    expect(robot.jeu.mouvement).not.toBe('tir')
    robot.jeu.garder('pieds', false)
    robot.jouer(0.5)
    expect(robot.relever().some((vu) => vu.nom === 'tir' && vu.gros)).toBe(false)
  })
})
