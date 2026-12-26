import { Clavier } from './clavier'
import { Doigts } from './doigts'
import { Manette } from './manette'
import { Souris } from './souris'

/** Les gestes ponctuels, quelle que soit la commande qui les déclenche. */
export type Action = 'saut' | 'glisse' | 'dash' | 'fouet' | 'encre' | 'rail' | 'frappe' | 'arme' | 'contre' | 'finisher' | 'changer' | 'menu' | 'retour' | 'perso' | 'capuche' | 'son'

/** Exécute une action. Renvoie faux si le jeu n'en fait rien : la touche garde alors son rôle dans la page. */
export type Agir = (action: Action) => boolean

/** Ce que le joueur demande à cet instant. */
export interface Demande {
  /** Direction sur l'écran : x vers la droite, y vers l'avant. */
  x: number
  y: number
  sautGarde: boolean
  glisseGarde: boolean
  fouetGarde: boolean
  encreGardee: boolean
  railGarde: boolean
  frappeGardee: boolean
  armeGardee: boolean
  contreGarde: boolean
  /** Regard depuis la dernière image, en radians : vers la gauche, vers le haut de la caméra. */
  lacet: number
  tangage: number
}

export interface ElementsDeJeu {
  /** La toile du jeu : on y clique, on y pose les doigts. */
  scene: HTMLElement
  /** Les boutons ronds du téléphone. */
  boutonSaut: HTMLElement
  boutonGlisse: HTMLElement
  boutonDash: HTMLElement
  boutonFouet: HTMLElement
  boutonEncre: HTMLElement
  boutonRail: HTMLElement
  boutonFrappe: HTMLElement
  boutonArme: HTMLElement
  boutonChanger: HTMLElement
  boutonContre: HTMLElement
  manche: HTMLElement
}

/** Réunit clavier, souris, doigts et manette en une seule demande : le jeu ne sait pas laquelle a servi. */
export class Commandes {
  private readonly souris: Souris
  private readonly clavier: Clavier
  private readonly doigts: Doigts
  private readonly manette: Manette

  constructor(elements: ElementsDeJeu, agir: Agir) {
    this.clavier = new Clavier(agir)
    this.souris = new Souris(elements.scene, agir)
    this.doigts = new Doigts(elements, agir)
    this.manette = new Manette(agir)
  }

  /** Quand le panneau s'ouvre, la souris et la touche Tab lui reviennent. */
  set libres(oui: boolean) {
    this.clavier.libre = this.souris.libre = oui
    if (oui) this.souris.relacher()
    else this.souris.capturer()
  }

  /** Appelée quand le joueur a libéré la souris avec Échap. */
  set quandPerdue(reagir: () => void) {
    this.souris.quandPerdue = reagir
  }

  /** À appeler une fois par image. `sensibilite` multiplie la vitesse du regard. */
  lire(dt: number, sensibilite: number): Demande {
    const sources = [this.clavier, this.doigts, this.manette.lire(dt)]
    const regards = [this.souris.relever(dt), this.doigts.relever(), this.manette.regard]
    return {
      x: sources.reduce((somme, source) => somme + source.x, 0),
      y: sources.reduce((somme, source) => somme + source.y, 0),
      sautGarde: sources.some((source) => source.sautGarde),
      glisseGarde: sources.some((source) => source.glisseGarde),
      fouetGarde: sources.some((source) => source.fouetGarde),
      encreGardee: sources.some((source) => source.encreGardee),
      railGarde: sources.some((source) => source.railGarde),
      frappeGardee: this.souris.frappeGardee || sources.some((source) => source.frappeGardee),
      armeGardee: this.souris.armeGardee || sources.some((source) => source.armeGardee),
      contreGarde: this.souris.contreGarde || sources.some((source) => source.contreGarde),
      lacet: regards.reduce((somme, regard) => somme + regard.lacet, 0) * sensibilite,
      tangage: regards.reduce((somme, regard) => somme + regard.tangage, 0) * sensibilite,
    }
  }
}
