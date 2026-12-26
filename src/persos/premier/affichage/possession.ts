import type { Brins } from '../../../affichage/brins'
import { type Perso, uniformesFondu } from '../../../affichage/perso'
import { palier } from '../../../commun/maths'
import { criniere } from './criniere'
import type { Gouttes } from './gouttes'
import type { VueDuPremier } from './vue'

/** L'encre le recouvre en ce temps, puis le quitte en celui-ci : dessous, il a changé. En secondes. */
const [RECOUVRE, DECOUVRE] = [0.12, 0.34]
/** Sorti de son territoire, il reste transformé ce temps-là : passer le bord ne le fait pas clignoter. En secondes. */
const TIENT = 0.35
/** Il est encore au-dessus de son territoire jusqu'à cette hauteur, en mètres. */
const AU_DESSUS = 14
const [MILIEU, GOUTTES] = [1, 14]

/** Dans son territoire, il se transforme : l'encre le recouvre, puis tombe, et il a changé. Son modèle est dans `sources-perso/territoire.py`. */
export class Possession {
  private possede = false
  private dehors = Infinity
  /** Où en est le changement en cours : il est tout noir à 0. Négatif, l'encre monte ; positif, elle tombe. En secondes. */
  private change = Infinity
  private readonly criniere: Brins

  /** À créer tant que le perso est au repos. */
  constructor(private readonly perso: Perso, private readonly gouttes: Gouttes) {
    this.criniere = criniere(perso)
  }

  effacer(): void {
    this.dehors = this.change = Infinity
    this.devenir(false)
  }

  /** À appeler une fois sa pose choisie, après ce qui le fond déjà dans l'encre. */
  avancer(vue: VueDuPremier, dt: number): void {
    this.dehors = this.chezLui(vue) ? 0 : this.dehors + dt
    const veut = this.dehors < TIENT
    if (veut !== this.possede && this.change >= 0) this.change = -RECOUVRE
    const avant = this.change
    this.change += dt
    if (avant < 0 && this.change >= 0) {
      this.devenir(veut)
      this.gouttes.eclater([vue.x, vue.y + MILIEU, vue.z], [0, 0.6, 0], 4, GOUTTES, vue.y)
    }
    const { uNoirceur, uPossede } = uniformesFondu
    const couvert = this.change < 0 ? 1 + this.change / RECOUVRE : 1 - palier(0, DECOUVRE, this.change)
    uNoirceur.value = Math.max(uNoirceur.value, couvert)
    uPossede.value = this.possede ? 1 : 0
    if (this.possede) this.criniere.avancer(dt)
    else this.criniere.oublier()
  }

  private devenir(possede: boolean): void {
    this.possede = possede
    this.perso.posseder(possede)
    uniformesFondu.uPossede.value = possede ? 1 : 0
  }

  /** Il est dans son territoire, ou au-dessus. */
  private chezLui({ flaque, x, y, z }: VueDuPremier): boolean {
    return flaque !== null && flaque.la && y > flaque.y - 1 && y < flaque.y + AU_DESSUS && flaque.contient({ x, y: flaque.y, z })
  }
}
