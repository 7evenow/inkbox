import { Clavier } from './clavier'
import { Doigts } from './doigts'
import { Manette } from './manette'
import { Souris } from './souris'

/** Les gestes ponctuels, quelle que soit la commande qui les déclenche. */
export type Action = 'saut' | 'menu' | 'retour' | 'capuche'

/** Exécute une action. Renvoie faux si le jeu n'en fait rien : la touche garde alors son rôle dans la page. */
export type Agir = (action: Action) => boolean

/** Ce que le joueur demande à cet instant. */
export interface Demande {
  /** Direction sur l'écran : x vers la droite, y vers l'avant. */
  x: number
  y: number
  sautGarde: boolean
  /** Regard depuis la dernière image, en radians : vers la gauche, vers le haut de la caméra. */
  lacet: number
  tangage: number
}

export interface ElementsDeJeu {
  /** La toile du jeu : on y clique, on y pose les doigts. */
  scene: HTMLElement
  /** Le bouton rond du téléphone. */
  boutonSaut: HTMLElement
  manche: HTMLElement
}

/** Réunit clavier, souris, doigts et manette en une seule demande : le jeu ne sait pas laquelle a servi. */
export class Commandes {
  readonly souris: Souris
  private readonly clavier: Clavier
  private readonly doigts: Doigts
  private readonly manette: Manette

  constructor(elements: ElementsDeJeu, agir: Agir) {
    this.clavier = new Clavier(agir)
    this.souris = new Souris(elements.scene)
    this.doigts = new Doigts(elements, agir)
    this.manette = new Manette(agir)
  }

  /** À appeler une fois par image. `sensibilite` multiplie la vitesse du regard. */
  lire(dt: number, sensibilite: number): Demande {
    const sources = [this.clavier, this.doigts, this.manette.lire(dt)]
    const regards = [this.souris.relever(dt), this.doigts.relever(), this.manette.regard]
    return {
      x: sources.reduce((somme, source) => somme + source.x, 0),
      y: sources.reduce((somme, source) => somme + source.y, 0),
      sautGarde: sources.some((source) => source.sautGarde),
      lacet: regards.reduce((somme, regard) => somme + regard.lacet, 0) * sensibilite,
      tangage: regards.reduce((somme, regard) => somme + regard.tangage, 0) * sensibilite,
    }
  }
}
