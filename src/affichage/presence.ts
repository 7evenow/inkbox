import { deLaBase, type Signal } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { Bruits } from '../son/bruits'
import type { Son } from '../son/son'
import type { Camera } from './camera'
import { Consignes } from './consignes'
import { Gestes } from './gestes'
import type { Loge } from './loge'
import type { Mannequins } from './mannequins'
import type { Moule } from './moule'
import { Perso } from './perso'
import { Poussiere } from './poussiere'
import { type Eclair, sansEclair } from './rendu'
import { Vue } from './vue'

/** Ce qu'un perso trouve en entrant en jeu. `J` : la partie telle qu'il la voit, avec ses pouvoirs à lui. */
export interface Outils<J extends Jeu = Jeu> {
  readonly jeu: J
  /** Son modèle, déjà lu. */
  readonly moule: Moule
  /** Sa place dans l'image. Il ne pose rien ailleurs : quand il s'en va, tout s'en va avec lui. */
  readonly loge: Loge
  readonly camera: Camera
  readonly mannequins: Mannequins
  readonly son: Son
}

/** Ce dont tout perso est fait à l'image. */
export interface Parties {
  readonly corps: Perso
  readonly vue: Vue
  readonly gestes: Gestes
  readonly poussiere: Poussiere
  readonly bruits: Bruits
  readonly consignes: Consignes
}

/** Celles de la base, telles quelles : de quoi courir, sauter et s'agripper. Un perso qui a les siennes recopie cette liste dans son dossier, et les y met à leur place. */
export function deBase({ moule, loge, son }: Outils): Parties {
  const corps = new Perso(moule)
  return { corps, vue: new Vue(), gestes: new Gestes(corps), poussiere: new Poussiere(loge), bruits: new Bruits(son), consignes: new Consignes() }
}

/** Un choix oui ou non, qu'il ajoute au panneau de réglages : une tenue, par exemple. `action` : celle de ses touches qui le change aussi. */
export interface Choix {
  readonly nom: string
  readonly action?: string
  lire(): boolean
  changer(oui: boolean): void
}

/**
 * Un perso à l'image et à l'oreille. Telle quelle, cette classe suffit à courir, sauter et s'agripper.
 * Un perso qui a des effets l'étend dans son dossier, et glisse les siens autour de `super` : la partie l'appelle toujours dans cet ordre,
 * `rythme`, `reagir` pour chaque événement, `bouger`, `suivre`, puis `filmer`.
 */
export class Presence<T extends Parties = Parties, J extends Jeu = Jeu> {
  /** Ses choix, dans le panneau de réglages. */
  readonly choix: readonly Choix[] = []
  /** Le cache, ou le remontre. */
  readonly montrer: (visible: boolean) => void
  /** L'image claque en noir et blanc : jamais, si le perso n'y écrit rien. */
  readonly eclair: Eclair = sansEclair()

  constructor(
    readonly outils: Outils<J>,
    readonly parties: T,
  ) {
    this.montrer = outils.loge.habiter(parties.corps)
  }

  /**
   * Il entre en jeu, parfois en pleine course. Ses effets se rangent comme chaque fois qu'il réapparaît, puis l'image reprend là où en est la partie.
   * Appelé une seule fois, quand tout ce qui est à lui existe.
   */
  entrer(): void {
    const { jeu } = this.outils
    const { vue, gestes } = this.parties
    vue.retenir(jeu)
    vue.placer(jeu, 1)
    this.reagir({ nom: 'retour' })
    gestes.entrer(vue)
  }

  /** À quelle vitesse passe le temps du jeu, de 0 à 1. `dt` : le temps du joueur, en secondes. Appelé une fois par image, avant tout le reste. */
  rythme(_dt: number): number {
    return 1
  }

  reagir(evenement: Signal): void {
    const { vue, gestes, poussiere, bruits, consignes } = this.parties
    if (evenement.nom === 'retour') consignes.oublier()
    // Il tape le sol : l'image le sent.
    if (deLaBase(evenement) && evenement.nom === 'choc' && evenement.moment === 'sol') this.outils.camera.secouer(0.8)
    gestes.reagir(evenement, vue)
    poussiere.reagir(evenement, vue)
    bruits.reagir(evenement)
  }

  /** Il prend sa place, puis sa pose. Ensuite viennent les mannequins, qui peuvent s'y accrocher. */
  bouger(dt: number): void {
    const { corps, vue, gestes } = this.parties
    corps.place.position.set(vue.x, vue.y, vue.z)
    corps.place.rotation.y = vue.cap
    this.preparer(dt)
    gestes.avancer(vue, this.outils.jeu.reglages, dt)
  }

  /** Il est à sa place, et n'a pas encore sa pose : ce qui la change. */
  protected preparer(_dt: number): void {}

  /** Cette scène-là se joue mieux sans ce mannequin : il boucherait l'image. */
  cache(_n: number): boolean {
    return false
  }

  /** Tout le monde a sa pose : ce qui le suit, ses pas, ses bruits. `dtReel` : le temps du joueur, jamais au ralenti. */
  suivre(dt: number, _dtReel: number): void {
    const { vue, gestes, poussiere, bruits } = this.parties
    const { reglages } = this.outils.jeu
    if (gestes.piedPose) {
      poussiere.poserUnPied(vue)
      bruits.poserUnPied(vue.surUnMur ? Math.hypot(vue.vitesse, vue.vy) : vue.vitesse)
    }
    poussiere.avancer(vue, reglages, dt)
    bruits.suivre(vue, reglages)
  }

  /** La caméra est en place : il peut encore la déplacer. `bouge` : le joueur demande déjà autre chose. `dt` : le temps du joueur. */
  filmer(_bouge: boolean, _dt: number): void {}

  /** Il n'est plus joué. Sa loge se ferme juste après. */
  fermer(): void {
    this.parties.bruits.fermer()
  }
}
