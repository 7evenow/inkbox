/** Ce que les parties de l'éditeur partagent : le film, l'instant montré, ce qui est choisi. */
import type { Perso } from '../../src/affichage/perso'
import type { Film, Qui } from '../../src/cinematique/film/format'
import type { Etat } from '../../src/cinematique/film/jouer'
import type { Carnet } from './carnet'
import type { Element, Piste } from './pistes'

export interface Choix {
  readonly piste: Piste
  readonly element: Element
}

export interface Contexte {
  readonly carnet: Carnet
  readonly film: Film
  /** Les lignes de la timeline, et si tout s'y change ou seulement les poses. */
  readonly pistes: readonly Piste[]
  readonly modifiable: boolean
  /** L'instant montré, en secondes. */
  readonly t: number
  readonly choix: Choix | null
  /** La vitesse de leur pas, en m/s. */
  readonly allure: number
  choisir(choix: Choix | null): void
  aller(t: number): void
  pause(): void
  /** Où ils sont à cet instant. */
  ou(t: number): Record<Qui, Etat>
  /** Les animations qu'on peut lui faire jouer. */
  animations(qui: Qui): readonly string[]
  /** Son corps comme les scènes le montrent, avec tous ces mouvements, pour l'aperçu. */
  corps(qui: Qui): Perso
  /** À qui est ce mouvement : au modèle de l'un d'eux, ou à personne en particulier. */
  propre(qui: Qui, nom: string): Qui | null
  /** Ce que la vue libre montre : sa place, ce qu'elle vise, son champ. Null avec la caméra du film. */
  vueLibre(): { oeil: [number, number, number]; vise: [number, number, number]; champ: number } | null
  /** L'os dont on retouche la pose. */
  os: string | null
  /** Qui d'autre se sert de ce geste, écrit ; rien s'il n'est qu'à un. */
  partage(qui: Qui, nom: string): string | undefined
  dire(mot: string): void
}

export const secondes = (t: number): string => {
  const m = Math.floor(t / 60)
  return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0').replace('.', ',')}`
}
