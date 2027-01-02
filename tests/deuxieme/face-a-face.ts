import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Mannequin } from '../../src/simulation/adversaires/mannequin'
import { PAS } from '../../src/simulation/horloge'
import type { Element, Ville } from '../../src/ville/elements'
import { Robot, terrainVague } from './robots'

/** En mètres, devant elle, à sa gauche, et au-dessus du sol. */
type Places = readonly (readonly [devant: number, gauche?: number, haut?: number])[]

/** Tournée vers +z, et des mannequins posés là. Ils ne se défendent pas. */
export function face(places: Places, ...elements: Element[]): Robot {
  return entourer(places.map(([z, x = 0, y = 0]) => ({ x, y, z, cap: 180 })), elements)
}

/** Face à des gens de la bande, une batte à la main. Eux non plus ne se défendent pas. */
export function faceALaBande(places: Places = [[1.4]], ...elements: Element[]): Robot {
  return entourer(places.map(([z, x = 0, y = 0]) => ({ x, y, z, cap: 180, arme: 'batte' })), elements)
}

function entourer(mannequins: Ville['mannequins'], elements: readonly Element[]): Robot {
  const robot = new Robot({ ...terrainVague(...elements), mannequins })
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.regarder(0, 0)
  Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
  // Les anciens enchaînements : le nouveau combo a ses propres essais (`boxe.test.ts`).
  robot.jeu.pouvoirs.reglages.combat.boxe = 0
  return robot
}

/** Le mannequin numéro `n`. */
export const lui = ({ jeu }: Robot, n = 0): Mannequin => jeu.adversaires.mannequins[n]!

/** Celui-là l'attaque, seul : son coup porte dans ce temps-là, en secondes. */
export function attaquer(robot: Robot, prepare: number, qui: Mannequin = lui(robot)): void {
  const { jeu, jeu: { adversaires: { menace } } } = robot
  menace.reveiller(jeu)
  menace.attaquant = qui
  qui.attaquer(prepare)
}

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

/** D'un appui un peu plus long : elle garde la touche jusqu'à ce qu'un coup ait porté. Rend celui-là. */
export function appuyer(robot: Robot, touche: 'poings' | 'pieds'): Touche {
  const { jeu } = robot
  let vu: Touche | undefined
  jeu.presser(touche)
  jeu.garder(touche, true)
  robot.jusqua(() => {
    vu = robot.relever().find((un): un is Touche => un.nom === 'touché' && !un.leger)
    return vu !== undefined
  }, 1)
  jeu.garder(touche, false)
  return vu!
}
