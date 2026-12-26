import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Mannequin } from '../../src/simulation/adversaires/mannequin'
import { PAS } from '../../src/simulation/horloge'
import type { Element } from '../../src/ville/elements'
import { Robot, terrainVague } from './robots'

/** Tournée vers +z, et des mannequins posés là, en mètres devant elle et à sa gauche. Ils ne se défendent pas. */
export function face(places: readonly (readonly [devant: number, gauche?: number])[], ...elements: Element[]): Robot {
  const robot = new Robot({ ...terrainVague(...elements), mannequins: places.map(([z, x = 0]) => ({ x, y: 0, z, cap: 180 })) })
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.regarder(0, 0)
  Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
  return robot
}

/** Le mannequin numéro `n`. */
export const lui = ({ jeu }: Robot, n = 0): Mannequin => jeu.adversaires.mannequins[n]!
export type Touche = Extract<Evenement, { nom: 'touché' }>

/** Presse sans arrêt, tour à tour, jusqu'à ce que `combien` coups aient touché. Rend chacun, et le temps depuis le précédent. Les petits coups d'une rafale ne comptent pas. */
export function marteler(robot: Robot, touches: readonly ('poings' | 'pieds')[], combien: number): { coup: Touche; temps: number }[] {
  const vus: { coup: Touche; temps: number }[] = []
  let depuis = 0
  robot.jusqua(() => {
    robot.jeu.presser(touches[vus.length % touches.length]!)
    depuis += PAS
    for (const evenement of robot.relever()) {
      if (evenement.nom !== 'touché' || evenement.leger) continue
      vus.push({ coup: evenement, temps: depuis })
      depuis = 0
    }
    return vus.length >= combien
  }, 8)
  return vus
}
