import { melanger, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'

/** Celui qu'elle vient de finir, et le dernier debout : la vitesse du jeu au plus lent, combien de temps il y reste, et combien il met à en revenir, en secondes. */
const [UN, DERNIER] = [
  { lent: 0.42, tient: 0.05, revient: 0.16 },
  { lent: 0.25, tient: 0.12, revient: 0.26 },
]
/** Dès qu'elle repart, le jeu retrouve toute sa vitesse. */
const REPART: readonly Evenement['nom'][] = ['coup', 'saut', 'second saut', 'explosion', 'glissade', 'retour']

/** Le coup qui finit quelqu'un pèse : après l'arrêt du choc, on le voit partir au ralenti, un court instant. Au temps du joueur. */
export class Pesee {
  private lequel: typeof UN = UN
  /** Temps depuis la fin de l'arrêt : négatif, il dure encore. */
  private depuis = Infinity

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'coup de grâce') {
      this.lequel = evenement.dernier ? DERNIER : UN
      this.depuis = -evenement.arret
    } else if (REPART.includes(evenement.nom)) this.depuis = Infinity
  }

  /** Rend la vitesse du jeu, de 0 à 1. */
  avancer(dt: number): number {
    this.depuis += dt
    const { lent, tient, revient } = this.lequel
    if (this.depuis < 0 || this.depuis > tient + revient) return 1
    return melanger(lent, 1, palier(tient, tient + revient, this.depuis))
  }
}
