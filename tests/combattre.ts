import type { Attaque } from '../src/simulation/combat/combat'
import type { Mannequin } from '../src/simulation/combat/mannequin'
import type { Evenement } from '../src/simulation/jeu'
import type { Element } from '../src/ville/elements'
import { Robot, terrainVague } from './robots'

/** Un robot tourné vers +z, et des mannequins posés là, en mètres devant lui et à sa gauche. */
export function face(places: readonly (readonly [devant: number, gauche?: number])[], ...elements: Element[]): Robot {
  const robot = new Robot({ ...terrainVague(...elements), mannequins: places.map(([z, x = 0]) => ({ x, y: 0, z, cap: 180 })) })
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.regarder(0, 0)
  return robot
}

/** Les mêmes, qui ne se défendent jamais. */
export function calme(places: Parameters<typeof face>[0], ...elements: Element[]): Robot {
  const robot = face(places, ...elements)
  Object.assign(robot.reglages.combat, { attaque: 0, parade: 0 })
  return robot
}

/** Presse la touche, attend que le coup soit fini, et rend les coups donnés et ce qu'ils ont touché. */
export function taper(robot: Robot, fois: number, attaque: Attaque = 'rapide'): { coups: string[]; touches: string[] } {
  const { jeu } = robot
  const vus: Evenement[] = []
  for (let i = 0; i < fois; i++) {
    jeu.demanderFrappe(attaque)
    const avant = vus.length
    robot.jusqua(() => {
      vus.push(...jeu.relever())
      return vus.slice(avant).some(({ nom }) => nom === 'coup')
    }, 1.5)
    robot.jusqua(() => {
      vus.push(...jeu.relever())
      return jeu.combat.frappe.touche && jeu.combat.frappe.arret <= 0
    }, 1.5)
  }
  return {
    coups: vus.flatMap((vu) => (vu.nom === 'coup' ? [vu.coup] : [])),
    touches: vus.flatMap((vu) => (vu.nom === 'touché' ? [vu.coup] : [])),
  }
}

/** Garde la touche assez longtemps pour l'uppercut, et attend qu'il touche. */
export function soulever(robot: Robot): void {
  const { jeu } = robot
  jeu.demanderFrappe()
  jeu.ordres.frappeGardee = true
  robot.jusqua(() => jeu.combat.frappe.coup.nom === 'Uppercut' && jeu.combat.frappe.touche, 1.5)
  jeu.ordres.frappeGardee = false
  jeu.relever()
}

/** Le premier mannequin. */
export const seul = ({ jeu }: Robot): Mannequin => jeu.combat.mannequins[0]!
/** Ce qui est arrivé depuis la dernière fois. */
export const noms = ({ jeu }: Robot): string[] => jeu.relever().map(({ nom }) => nom)
