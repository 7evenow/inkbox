import { Clavier } from './clavier'
import { Doigts } from './doigts'
import { Manette } from './manette'
import { Souris } from './souris'
import type { Touche } from './touches'

/** Exécute une action, qu'elle soit à tous ou au perso en jeu. Renvoie faux si le jeu n'en fait rien : la touche garde alors son rôle dans la page. */
export type Agir = (action: string) => boolean

/** Ce que le joueur demande à cet instant. */
export interface Demande {
  /** Direction sur l'écran : x vers la droite, y vers l'avant. */
  x: number
  y: number
  /** Regard depuis la dernière image, en radians : vers la gauche, vers le haut de la caméra. */
  lacet: number
  tangage: number
  /** Les actions dont la touche est enfoncée. */
  gardees: ReadonlySet<string>
  /** De quoi il se sert. */
  enMain?: EnMain
}

export interface ElementsDeJeu {
  /** La toile du jeu : on y clique, on y pose les doigts. */
  scene: HTMLElement
  /** Les boutons ronds du téléphone que tous les persos partagent. */
  boutonSaut: HTMLElement
  boutonGlisse: HTMLElement
  manche: HTMLElement
}

/** De quoi il se sert, pour lui montrer la bonne touche. */
export type EnMain = 'clavier' | 'playstation' | 'xbox' | 'doigts'

/** Réunit clavier, souris, doigts et manette en une seule demande : le jeu ne sait pas laquelle a servi. */
export class Commandes {
  private readonly souris: Souris
  private readonly clavier: Clavier
  private readonly doigts: Doigts
  private readonly manette: Manette
  private manetteEnMain = false
  private doigtsEnMain = false

  constructor(elements: ElementsDeJeu, agir: Agir) {
    this.clavier = new Clavier(agir)
    this.souris = new Souris(elements.scene, agir)
    this.doigts = new Doigts(elements, agir)
    this.manette = new Manette(agir)
    addEventListener('keydown', () => (this.manetteEnMain = this.doigtsEnMain = false))
    addEventListener('pointerdown', ({ pointerType }) => {
      this.doigtsEnMain = pointerType !== 'mouse'
      this.manetteEnMain = false
    })
  }

  /**
   * Un perso entre en jeu : ses touches remplacent celles du précédent, sur tous les appareils. Voir `reunir`.
   * Une touche enfoncée à ce moment-là ne compte plus, sauf si elle est à tous : il faut la relâcher et la presser à nouveau.
   * `racine` : là où vont ses boutons ronds, sur un téléphone.
   */
  donner(touches: readonly Touche[], racine: HTMLElement): void {
    this.clavier.donner(touches)
    this.souris.donner(touches)
    this.manette.donner(touches)
    this.doigts.donner(touches, racine)
  }

  /** Quand le panneau s'ouvre, la souris et la touche Tab lui reviennent. */
  set libres(oui: boolean) {
    this.clavier.libre = this.souris.libre = oui
    if (oui) this.souris.relacher()
    else this.souris.capturer()
  }

  /** Ce qui est enfoncé à cet instant a servi à un menu : le jeu ne le reçoit pas. */
  oublier(): void {
    this.clavier.oublier()
    this.manette.oublier()
  }

  /** Appelée quand le joueur a libéré la souris avec Échap. */
  set quandPerdue(reagir: () => void) {
    this.souris.quandPerdue = reagir
  }

  get enMain(): EnMain {
    if (this.manetteEnMain) return this.manette.playstation ? 'playstation' : 'xbox'
    return this.doigtsEnMain ? 'doigts' : 'clavier'
  }

  /** À appeler une fois par image. `sensibilite` multiplie la vitesse du regard. */
  lire(dt: number, sensibilite: number): Demande {
    const sources = [this.clavier, this.doigts, this.manette.lire(dt)]
    const regards = [this.souris.relever(dt), this.doigts.relever(), this.manette.regard]
    if (this.manette.utilisee) this.manetteEnMain = true
    else if (regards[0]!.lacet !== 0 || regards[0]!.tangage !== 0) this.manetteEnMain = false
    return {
      x: sources.reduce((somme, source) => somme + source.x, 0),
      y: sources.reduce((somme, source) => somme + source.y, 0),
      lacet: regards.reduce((somme, regard) => somme + regard.lacet, 0) * sensibilite,
      tangage: regards.reduce((somme, regard) => somme + regard.tangage, 0) * sensibilite,
      enMain: this.enMain,
      gardees: new Set([...sources, this.souris].flatMap(({ gardees }) => [...gardees])),
    }
  }
}
