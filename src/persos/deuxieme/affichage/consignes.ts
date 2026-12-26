import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { melanger, palier } from '../../../commun/maths'
import type { Camera } from '../../../affichage/camera'
import type { VueDuDeuxieme } from './vue'

/** Une grande explosion la frappe : l'image se resserre tant qu'elle la tient, puis s'ouvre d'un coup pendant ce temps-là. Il lui en reste cette part tant qu'elle file. */
const [RETIENT, S_OUVRE, FILE] = [-0.45, 1.25, 0.35]
const [CLAQUE, CLAQUE_VITE] = [0.16, 26]
/** La caméra la laisse partir, puis la rattrape d'un coup entre ces deux moments, en secondes : on la voit s'arracher. */
const [LAISSEE, RATTRAPEE, RATTRAPE] = [8, 36, [0.05, 0.17]] as const
/** Ensuite elle vient tout près, et y reste : c'est la ville qui défile, elle ne rapetisse pas. D'ordinaire, elle recule de tant par m/s, jusque-là, en mètres. */
const [TOUT_PRES, D_ORDINAIRE, Y_VA, Y_VIENT] = [1.5, [0.085, 3], 11, 5] as const
/** Elle fait demi-tour et fonce vers l'image : la caméra lui laisse la place, ce temps-là, en secondes, et à cette vivacité. */
const [LAISSE, S_ECARTE] = [0.34, 16]
/** Le super saut ouvre plus encore, et la caméra ne vient que de cette part-là. Avant, l'image se resserre à mesure qu'elle arme. */
const [DECOLLE, EN_FUSEE, SE_RESSERRE] = [1.4, 0.6, 0.55]
const [EN_CHARGE, EN_VOL] = [0.35, 0.15]

const JETEE = ['propulsion', 'vers un bord', 'rebond', 'arc']
/** Une explosion l'a lancée, et elle n'a encore rien touché. */
const EN_L_AIR = ['envol', 'chute']
/** Alors la caméra reste d'autant plus près qu'elle va vite, entre ces deux vitesses, en m/s. */
const LANCEE = [7, 25] as const

/** Comment la caméra filme ses explosions. */
export class ConsignesDuDeuxieme extends Consignes {
  /** Temps depuis qu'une grande explosion l'a lâchée. */
  private depuis = Infinity
  /** Une explosion l'emporte, ou vient de le faire : la caméra monte et descend avec elle. */
  private lancee = false
  /** Le temps que la caméra lui laisse encore la place. */
  private place = 0

  override oublier(): void {
    this.depuis = Infinity
    this.lancee = false
    this.place = 0
  }

  override donner(vue: VueDuDeuxieme, { lacet }: Camera, dt: number): void {
    const { mouvement, depuisDebut, arme, frappe } = vue
    const jetee = JETEE.includes(mouvement)
    const part = jetee || mouvement === 'super saut'
    const auMur = mouvement === 'charge murale'
    this.depuis = frappe !== null ? 0 : this.depuis + dt
    const depuis = mouvement === 'super saut' ? depuisDebut : this.depuis
    this.suit = part ? melanger(LAISSEE, RATTRAPEE, palier(...RATTRAPE, depuis)) : VIVACITES.suit
    this.monte = auMur
    this.facade = auMur
    const file = mouvement === 'charge' || auMur || mouvement === 'vol'
    const plane = this.lancee && EN_L_AIR.includes(mouvement)
    this.lancee = part || file || plane
    this.emporte = this.lancee ? 1 : null
    const pres = jetee || file ? 1 : mouvement === 'super saut' ? EN_FUSEE : plane ? palier(...LANCEE, vue.vitesse) : 0
    this.recule = pres * (-TOUT_PRES - Math.min(D_ORDINAIRE[1], D_ORDINAIRE[0] * Math.hypot(vue.vitesse, auMur ? vue.vy : 0)))
    this.reculeVite = jetee ? Y_VA : file ? Y_VIENT : VIVACITES.recule
    this.place = vue.derape && Math.cos(vue.cap - lacet) < 0 ? LAISSE : this.place - dt
    if (this.place > 0) {
      this.recule = 0
      this.reculeVite = S_ECARTE
    }
    const claque = part && depuis < CLAQUE
    if (frappe !== null) this.champ = RETIENT
    else if (claque) this.champ = jetee ? S_OUVRE : DECOLLE
    else if (part) this.champ = FILE
    else this.champ = mouvement === 'charge' || auMur ? EN_CHARGE : mouvement === 'vol' ? EN_VOL : -SE_RESSERRE * palier(0.15, 1, arme)
    this.champVite = claque || frappe !== null ? CLAQUE_VITE : VIVACITES.champ
  }
}
