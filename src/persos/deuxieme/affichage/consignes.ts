import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { melanger, palier } from '../../../commun/maths'
import type { Camera } from '../../../affichage/camera'
import type { VueDuDeuxieme } from './vue'

/** Une grande explosion la frappe : l'image se resserre tant qu'elle la tient, puis s'ouvre d'un coup pendant ce temps-là. Il lui en reste cette part tant qu'elle file. */
const [RETIENT, S_OUVRE, FILE] = [-0.45, 1.5, 0.3]
const [CLAQUE, CLAQUE_VITE] = [0.16, 26]
/** La caméra la laisse partir, puis la rattrape d'un coup entre ces deux moments, en secondes : on la voit s'arracher. */
const [LAISSEE, RATTRAPEE, RATTRAPE] = [8, 36, [0.05, 0.17]] as const
/** Ensuite, plus elle va vite, plus la caméra recule : on la voit en entier, et on voit où elle va. De tant, en mètres, entre ces deux vitesses, en m/s. Pour tout le monde, c'est de tant par m/s, jusque-là : si vite, le champ s'ouvre aussi, et elle deviendrait minuscule. */
const [RECULE, DE_VITE, D_ORDINAIRE] = [0.55, [8, 34], [0.085, 3]] as const
const [Y_VA, Y_VIENT] = [9, 5]
/** Elle fait demi-tour et fonce vers l'image : la caméra lui laisse la place, ce temps-là, en secondes, et à cette vivacité. */
const [LAISSE, S_ECARTE] = [0.34, 16]
/** Le super saut ouvre plus encore, et la caméra s'en approche de cette part de ça, en mètres, et de ce dont elle reculerait d'ordinaire. Avant, l'image se resserre à mesure qu'elle arme. */
const [DECOLLE, EN_FUSEE, TOUT_PRES, SE_RESSERRE] = [1.4, 0.6, 2, 0.55]
const EN_CHARGE = 0.35
/** En vol, le champ s'ouvre avec sa vitesse, entre ces deux-là, en m/s, jusque-là. */
const [VITE, EN_VOL] = [[22, 44], [0.3, 1.3]] as const

const JETEE = ['propulsion', 'vers un bord', 'rebond', 'arc']
/** Une explosion l'a lancée, et elle n'a encore rien touché. */
const EN_L_AIR = ['envol', 'chute']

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
    const vole = mouvement === 'vol'
    this.monte = auMur || vole
    this.tientLeRegard = vole
    this.facade = auMur
    const file = mouvement === 'charge' || auMur || vole
    const plane = this.lancee && EN_L_AIR.includes(mouvement)
    this.lancee = part || file || plane
    this.emporte = this.lancee ? 1 : null
    const vite = Math.hypot(vue.vitesse, this.monte ? vue.vy : 0)
    const dOrdinaire = Math.min(D_ORDINAIRE[1], D_ORDINAIRE[0] * vite)
    if (mouvement === 'super saut') this.recule = -EN_FUSEE * (TOUT_PRES + dOrdinaire)
    else this.recule = this.lancee ? RECULE * palier(...DE_VITE, vite) - dOrdinaire : 0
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
    else this.champ = mouvement === 'charge' || auMur ? EN_CHARGE : vole ? melanger(...EN_VOL, palier(...VITE, Math.hypot(vue.vitesse, vue.vy))) : -SE_RESSERRE * palier(0.15, 1, arme)
    this.champVite = claque || frappe !== null ? CLAQUE_VITE : VIVACITES.champ
  }
}
