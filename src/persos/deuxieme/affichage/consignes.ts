import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { melanger, palier } from '../../../commun/maths'
import type { Camera } from '../../../affichage/camera'
import type { VueDuDeuxieme } from './vue'

/** Une grande explosion la frappe : l'image se resserre tant qu'elle la tient, puis s'ouvre d'un coup pendant ce temps-là. Il lui en reste cette part tant qu'elle file. */
const [RETIENT, S_OUVRE, FILE] = [-0.45, 1.25, 0.35]
const [CLAQUE, CLAQUE_VITE] = [0.16, 26]
/** La caméra la laisse partir, puis la rattrape d'un coup entre ces deux moments, en secondes : on la voit s'arracher. */
const [LAISSEE, RATTRAPEE, RATTRAPE] = [8, 36, [0.04, 0.15]] as const
/** Ensuite elle vient tout près, et y reste : c'est la ville qui défile, elle ne rapetisse pas. D'ordinaire, elle recule de tant par m/s, jusque-là, en mètres. */
const [TOUT_PRES, D_ORDINAIRE, Y_VA] = [1.35, [0.085, 3], 11] as const
/** Le super saut ouvre plus encore. Avant, l'image se resserre à mesure qu'elle arme. */
const [DECOLLE, SE_RESSERRE] = [1.4, 0.55]
const [EN_CHARGE, EN_VOL] = [0.55, 0.25]

const JETEE = ['propulsion', 'vers un bord', 'rebond', 'arc']

/** Comment la caméra filme ses explosions. */
export class ConsignesDuDeuxieme extends Consignes {
  /** Temps depuis qu'une grande explosion l'a lâchée. */
  private depuis = Infinity

  override oublier(): void {
    this.depuis = Infinity
  }

  override donner(vue: VueDuDeuxieme, _camera: Camera, dt: number): void {
    const { mouvement, depuisDebut, arme, frappe } = vue
    const jetee = JETEE.includes(mouvement)
    const part = jetee || mouvement === 'super saut'
    const auMur = mouvement === 'charge murale'
    this.depuis = frappe !== null ? 0 : this.depuis + dt
    const depuis = mouvement === 'super saut' ? depuisDebut : this.depuis
    this.suit = part ? melanger(LAISSEE, RATTRAPEE, palier(...RATTRAPE, depuis)) : VIVACITES.suit
    this.emporte = part || auMur || mouvement === 'vol' ? 1 : null
    this.monte = auMur
    this.facade = auMur
    this.recule = jetee ? -TOUT_PRES - Math.min(D_ORDINAIRE[1], D_ORDINAIRE[0] * vue.vitesse) : 0
    this.reculeVite = jetee ? Y_VA : VIVACITES.recule
    const claque = part && depuis < CLAQUE
    if (frappe !== null) this.champ = RETIENT
    else if (claque) this.champ = jetee ? S_OUVRE : DECOLLE
    else if (part) this.champ = FILE
    else this.champ = mouvement === 'charge' || auMur ? EN_CHARGE : mouvement === 'vol' ? EN_VOL : -SE_RESSERRE * palier(0.15, 1, arme)
    this.champVite = claque || frappe !== null ? CLAQUE_VITE : VIVACITES.champ
  }
}
