import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { melanger, palier } from '../../../commun/maths'
import type { Camera } from '../../../affichage/camera'
import type { VueDuDeuxieme } from './vue'

/** Une propulsion ouvre l'image d'un coup pendant ce temps-là, et il lui en reste cette part tant qu'elle file. */
const [CLAQUE, FILE] = [0.14, 0.45]
/** La caméra reste d'abord sur place, puis la rattrape entre ces deux moments : on la voit partir. */
const [DISTANCEE, RATTRAPE] = [6, [0.06, 0.36]] as const
/** Le super saut ouvre plus encore. Avant, l'image se resserre à mesure qu'elle arme. */
const [DECOLLE, SE_RESSERRE] = [1.3, 0.55]
const [EN_CHARGE, EN_VOL] = [0.55, 0.25]
const CLAQUE_VITE = 24

/** Comment la caméra filme ses explosions. */
export class ConsignesDuDeuxieme extends Consignes {
  override donner(vue: VueDuDeuxieme, _camera: Camera, _dt: number): void {
    const { mouvement, depuisDebut, arme } = vue
    const lancee = mouvement === 'propulsion' || mouvement === 'vers un bord' || mouvement === 'arc'
    const part = lancee || mouvement === 'super saut'
    const auMur = mouvement === 'charge murale'
    this.suit = part ? melanger(DISTANCEE, VIVACITES.suit, palier(...RATTRAPE, depuisDebut)) : VIVACITES.suit
    this.emporte = part || auMur || mouvement === 'vol' ? 1 : null
    this.monte = auMur
    this.facade = auMur
    const claque = part && depuisDebut < CLAQUE
    this.champ = claque ? (lancee ? 1 : DECOLLE) : part ? FILE : mouvement === 'charge' || auMur ? EN_CHARGE : mouvement === 'vol' ? EN_VOL : -SE_RESSERRE * palier(0.15, 1, arme)
    this.champVite = claque ? CLAQUE_VITE : VIVACITES.champ
  }
}
