import { borner } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import { aLaPlace, type Duo, preparer } from './duo'
import type { Forme } from './formes'
import type { Partition } from './partition'
import { A_LA_LAME } from './scenes-lame'
import { AUX_POINGS } from './scenes-poings'
import { AUX_TENTACULES } from './scenes-tentacules'

/** Ce que rapporte chaque chose, en coups rapides. Contrer rapporte peu : attendre les coups remplit la barre bien moins vite qu'aller les donner. */
export const RAPPORTE = { coup: 1, encore: 0.25, contre: 1, parfaite: 2, acheve: 2 } as const
/** Il ne va pas chercher sa victime plus loin que ça, ni plus haut ou plus bas. En mètres. */
const [PORTEE, HAUTEUR] = [7, 1]
/** Il peut lâcher ces mouvements-là pour en faire un. */
const LACHE: readonly string[] = ['coup', 'lasso', 'esquive', 'contre', 'encaisser']

/** Les scènes, avec chaque arme : chacune son tour. Leur caméra est dans `affichage/scenes.ts`. */
export const SCENES: Readonly<Record<Forme, readonly Partition[]>> = { normale: AUX_POINGS, lame: A_LA_LAME, tentacules: AUX_TENTACULES }

/** Sa barre de finisher, et la scène qui la vide. */
export class Finisher {
  /** De 0 à 1. */
  barre = 0
  /** Celle qu'il joue, jusqu'à la fin de son dernier geste. */
  duo: Duo | null = null
  /** Ce avec quoi il a touché en dernier : il finira avec. Presser triangle sort déjà son arme, donc ce qu'il a en main ne dit rien. */
  private avec: Forme = 'normale'
  /** Avec chaque arme, laquelle vient ensuite. */
  private tour: Record<Forme, number> = { normale: 0, lame: 0, tentacules: 0 }

  get pret(): boolean {
    return this.barre >= 1
  }

  /** Celle que rien n'arrête : le coup qui achève n'a pas encore porté. */
  get scene(): Duo | null {
    return this.duo?.acheve ? null : this.duo
  }

  revenir(): void {
    this.barre = 0
    this.duo = null
    this.avec = 'normale'
    this.tour = { normale: 0, lame: 0, tentacules: 0 }
  }

  /** Il se bat bien : la barre monte. Pas pendant une scène, qui se paierait elle-même. */
  gagner(jeu: Jeu, quoi: keyof typeof RAPPORTE): void {
    const { finisher } = jeu.pouvoirs.reglages.combat
    if (quoi === 'coup' && !this.scene) this.avec = jeu.pouvoirs.combat.style
    if (this.scene || this.pret || finisher === 0) return
    this.barre = borner(this.barre + RAPPORTE[quoi] / finisher, 0, 1)
    // Des quarts de coups : la somme peut finir juste sous 1.
    if (this.barre > 1 - 1e-6) {
      this.barre = 1
      jeu.signaler({ nom: 'finisher prêt' })
    }
  }

  /** Il en fait un, s'il le peut : la barre pleine, les pieds au sol, et quelqu'un à portée. Vrai si la scène commence. */
  commencer(jeu: Jeu): boolean {
    const { corps, terrain, adversaires } = jeu
    const { combat } = jeu.pouvoirs
    if (this.duo || !corps.auSol || jeu.pouvoirs.liquide || !corps.peutSeRelever(terrain) || (jeu.tient && !LACHE.includes(jeu.mouvement))) return false
    const lui = this.pret ? this.victime(jeu) : null
    if (!lui) {
      jeu.signaler({ nom: 'finisher refusé' })
      return false
    }
    const forme = this.avec === 'normale' ? 'normale' : combat.formes.arme
    const laquelle = this.choisir(jeu, forme, lui)
    this.tour[forme] = laquelle + 1
    this.barre = 0
    this.duo = preparer(jeu, SCENES[forme][laquelle]!, lui)
    combat.attaque = forme === 'normale' ? 'rapide' : 'arme'
    adversaires.menace.renoncer()
    lui.offrir()
    jeu.signaler({ nom: 'finisher', forme, laquelle, dx: this.duo.dx, dz: this.duo.dz })
    return true
  }

  /** Chacune son tour. Celles où il court ont besoin de place devant lui : s'il n'y en a pas, il passe à la suivante. */
  private choisir(jeu: Jeu, forme: Forme, lui: Mannequin): number {
    const scenes = SCENES[forme]
    const ordre = scenes.map((_, i) => (this.tour[forme] + i) % scenes.length)
    return ordre.find((i) => aLaPlace(jeu, scenes[i]!, lui)) ?? ordre[0]!
  }

  /** Le coup qui l'achève a porté : le combat reprend aussitôt. Il peut déjà repartir, sauter, ou en frapper un autre. */
  finir(jeu: Jeu): void {
    if (!this.scene) return
    this.duo!.acheve = true
    jeu.signaler({ nom: 'finisher fini' })
  }

  /** Il passe à autre chose. */
  ranger(jeu: Jeu): void {
    this.finir(jeu)
    this.duo = null
  }

  /** Celui qu'il frappait, ou le plus proche là où il pousse. Un contre vient de le coucher : il compte aussi, s'il n'y a personne debout. */
  private victime(jeu: Jeu): Mannequin | null {
    const { corps, adversaires } = jeu
    const { combat } = jeu.pouvoirs
    const aPortee = (lui: Mannequin): boolean => Math.abs(lui.y - corps.y) < HAUTEUR && Math.hypot(lui.x - corps.x, lui.z - corps.z) < PORTEE
    const vise = combat.viser(jeu, PORTEE)
    if (vise?.surSesPieds && aPortee(vise)) return vise
    return adversaires.mannequins.find((lui) => lui.auTapis && aPortee(lui)) ?? null
  }
}
