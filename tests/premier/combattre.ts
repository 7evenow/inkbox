import type { Attaque } from '../../src/persos/premier/simulation/combat/combat'
import type { Coup } from '../../src/persos/premier/simulation/combat/coups'
import type { Arme } from '../../src/persos/premier/simulation/combat/formes'
import type { Evenement } from '../../src/persos/premier/simulation/evenements'
import type { Mannequin } from '../../src/simulation/adversaires/mannequin'
import { PAS } from '../../src/simulation/horloge'
import type { Element } from '../../src/ville/elements'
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
  Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
  return robot
}

/** Presse la touche, attend que le coup soit fini, et rend les coups donnés et ce qu'ils ont touché. */
export function taper(robot: Robot, fois: number, attaque: Attaque = 'rapide'): { coups: string[]; touches: string[] } {
  const { jeu } = robot
  const vus: Evenement[] = []
  for (let i = 0; i < fois; i++) {
    jeu.presser(attaque === 'arme' ? 'arme' : 'frappe')
    const avant = vus.length
    robot.jusqua(() => {
      vus.push(...robot.relever())
      return vus.slice(avant).some(({ nom }) => nom === 'coup')
    }, 1.5)
    robot.jusqua(() => {
      vus.push(...robot.relever())
      return jeu.pouvoirs.combat.frappe.touche && jeu.pouvoirs.combat.frappe.arret <= 0
    }, 1.5)
  }
  return {
    coups: vus.flatMap((vu) => (vu.nom === 'coup' ? [vu.coup] : [])),
    touches: vus.flatMap((vu) => (vu.nom === 'touché' ? [vu.coup] : [])),
  }
}

/** Presse la touche sans arrêt, tant que ces coups-là n'ont pas tous touché. Rend le temps de chacun au suivant, en secondes. */
export function rythme(robot: Robot, coups: readonly Coup[]): number[] {
  const fois = coups.reduce((total, { encore = [] }) => total + 1 + encore.length, 0)
  const temps: number[] = []
  let depuis = 0
  robot.jusqua(() => {
    if (noms(robot).includes('touché')) {
      temps.push(depuis)
      depuis = 0
    }
    robot.jeu.presser('frappe')
    depuis += PAS
    return temps.length === fois
  }, 6)
  return temps
}

/** Garde la touche assez longtemps pour l'envoyer en l'air, et attend que le coup touche. */
export function soulever(robot: Robot): void {
  const { jeu, jeu: { pouvoirs: { combat: { frappe: avant } } } } = robot
  jeu.presser('frappe')
  jeu.pouvoirs.gardes.frappe = true
  robot.jusqua(() => jeu.pouvoirs.combat.frappe !== avant && jeu.pouvoirs.combat.frappe.coup.envole !== undefined && jeu.pouvoirs.combat.frappe.touche, 1.5)
  jeu.pouvoirs.gardes.frappe = false
  robot.relever()
}

/** Le premier mannequin. */
export const seul = ({ jeu }: Robot): Mannequin => jeu.adversaires.mannequins[0]!
/** Ce qui est arrivé depuis la dernière fois. */
export const noms = (robot: Robot): string[] => robot.relever().map(({ nom }) => nom)

/** Il a cette arme, rentrée, et on oublie ce qui est arrivé avant. */
export function armer(robot: Robot, arme: Arme): Robot {
  robot.jeu.pouvoirs.combat.formes.arme = arme
  robot.relever()
  return robot
}

/** Garde la touche de l'arme, jusqu'à ce que son coup lourd soit chargé de tant, puis la lâche. */
export function charger(robot: Robot, charge: number): void {
  const { jeu, jeu: { pouvoirs: { combat: { frappe: avant } } } } = robot
  jeu.presser('arme')
  jeu.pouvoirs.gardes.arme = true
  robot.jusqua(() => jeu.pouvoirs.combat.frappe !== avant && jeu.pouvoirs.combat.frappe.charge >= charge, 2.5)
  jeu.pouvoirs.gardes.arme = false
}

/** Ceux qui ne sont plus debout, par leur numéro. */
export const aTerre = ({ jeu }: Robot): number[] => jeu.adversaires.mannequins.flatMap(({ surSesPieds }, n) => (surSesPieds ? [] : [n]))
