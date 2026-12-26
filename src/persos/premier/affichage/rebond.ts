import { borner, lisser, palier } from '../../../commun/maths'

/** Un rebond dure ce temps-là, en secondes. La masse est écrasée au plus bas à cette part, après avoir touché. */
const [PERIODE, AU_PLUS_BAS] = [0.58, 0.17]
/** Elle monte jusque-là à pleine vitesse, en mètres. Plus elle est collante, plus elle tarde à quitter le sol. */
const [HAUTEUR, COLLE] = [1.05, 1.35]
/** Le rebond la traverse du nez à la queue : tant de retard par mètre, en secondes. Sa queue colle encore au sol quand sa tête monte. */
const RETARD = 0.045
/** Écrasée en bas, étirée en chemin, elle redevient ronde en haut : deux ondes, l'une deux fois plus vive. */
const [LENTE, VIVE] = [0.42, 0.58]

/** La masse d'encre rebondit sur ce qu'elle court, comme un liquide épais : tout s'enchaîne sans à-coup. */
export class Rebond {
  /** Vrai à l'image où elle touche. */
  touche = false
  private phase = 0
  private ampleur = 0

  /** Elle s'écrase maintenant. */
  tomber(): void {
    this.phase = 0
  }

  avancer(actif: boolean, allure: number, dt: number): void {
    const avant = this.phase
    this.phase += dt / PERIODE
    this.ampleur = lisser(this.ampleur, actif ? palier(3, 18, allure) : 0, 10, dt)
    this.touche = actif && Math.floor(this.phase) !== Math.floor(avant)
  }

  /** Où en est ce qui passe tant de secondes après son nez, à tant de mètres derrière : sa hauteur, et de -1 (étiré) à 1 (écrasé). */
  retrouver(depuis: number, recul: number): { haut: number; ecrase: number } {
    const phase = this.phase - (depuis * 1.2 + Math.min(recul, 5) * RETARD) / PERIODE
    if (phase < 0) return { haut: 0, ecrase: 0 }
    const tour = (phase - AU_PLUS_BAS) * Math.PI * 2
    const entree = palier(0, 0.12, phase)
    const monte = (0.5 - 0.5 * Math.cos(tour)) ** COLLE
    const ballotte = LENTE * Math.cos(tour) + VIVE * Math.cos(2 * tour)
    return { haut: monte * HAUTEUR * this.ampleur * entree, ecrase: ballotte * borner(this.ampleur + 0.25, 0, 1) * entree }
  }
}
