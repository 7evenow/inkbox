import type { Perso } from '../affichage/perso'
import type { Partie } from '../partie'
import type { Apparence } from '../affichage/moule'
import type { Outils, Presence } from '../affichage/presence'
import type { Touche } from '../commandes/touches'
import type { Hud } from '../interface/hud'
import type { Groupes, ValeursDe } from '../reglages'
import type { Jeu } from '../simulation/jeu'

/**
 * La fiche d'un perso : tout ce qui est à lui, et rien que ça. Le jeu ne va jamais chercher ses affaires ailleurs.
 * Seuls son nom et son apparence sont obligatoires. Sans le reste, il a la base : il court, il saute, il s'agrippe.
 * Le mode d'emploi est dans `LISEZMOI.md`, à côté.
 *
 * `J` : la partie telle qu'il la voit, avec ses pouvoirs. `S` : sa présence. `G` : ses réglages. Avec eux, le compilateur vérifie que tout va ensemble.
 */
export interface FicheDePerso<J extends Jeu = Jeu, S extends Presence = Presence, G extends Groupes = Groupes> {
  /** Son nom, sur l'accueil et dans le panneau de réglages. */
  readonly nom: string
  /** En une phrase, ce qu'il a à lui : l'accueil l'écrit quand on le choisit. */
  readonly resume?: string
  /** Son modèle, ses animations, ses couleurs. */
  readonly apparence: Apparence
  /** Ses réglages, en plus de ceux de tout le monde. */
  readonly reglages?: G
  /** Ses touches, en plus de courir, regarder, sauter et glisser. */
  readonly touches?: readonly Touche[]
  /** Ses pouvoirs, ses armes, sa façon de se battre. */
  pouvoirs?(reglages: ValeursDe<G>): J['pouvoirs']
  /** Ses gestes, ses effets, ses sons, et comment la caméra le filme. */
  presence?(outils: Outils<J>): S
  /** Sa chorégraphie contre le colosse. Avancer rend vrai au dernier plan. */
  duel?(partie: Partie, rival: Perso, x: number, z: number, calme: boolean): { avancer(dt: number): boolean; fermer(): void }
  /** Ses jauges et ses marques. `racine` : sa place dans la page, vidée quand il s'en va. */
  hud?(presence: S, racine: HTMLElement): Hud
}
