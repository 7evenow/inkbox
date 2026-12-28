import type * as THREE from 'three'
import type { CombatDeBoss } from '../../simulation/boss/combat'
import type { Moule } from '../moule'
import type { OutilsDeScene } from '../scene-effets'
import type { VueDeMannequin } from '../vue'

/**
 * Un boss à l'image et à l'oreille : son corps, ses armes, ses grosses attaques. Chacun dit les siennes, dans son dossier (`boss` de sa fiche).
 * Ce qui est à tout le monde est dessiné ailleurs : les bandes au sol (`indicateurs.ts`) et sa barre de vie.
 */
export interface ImagesDeBoss {
  /** `lui` : où il en est à cette image. `dt` : le temps du jeu écoulé. */
  avancer(combat: CombatDeBoss, lui: VueDeMannequin, oeil: THREE.PerspectiveCamera, dt: number): void
  fermer(): void
}

export type FaireImagesDeBoss = (outils: OutilsDeScene, moule: Moule) => ImagesDeBoss
