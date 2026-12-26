import type { Camera } from '../../../affichage/camera'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'

/** Celui qu'elle vient de finir, et le dernier debout : la vitesse du jeu au plus lent, combien de temps il y reste, combien il met à en revenir, en secondes, et de combien la caméra se rapproche, de 0 à 1. */
const [UN, DERNIER] = [
  { lent: 0.4, tient: 0.06, revient: 0.18, pres: 0.6 },
  { lent: 0.32, tient: 0.1, revient: 0.24, pres: 1 },
]
/** Elle se rapproche à cette vivacité, et repart à celle-ci. */
const [VIENT, S_ELOIGNE] = [26, 5.5]
/** Dès qu'elle repart, le jeu retrouve toute sa vitesse. */
const REPART: readonly Evenement['nom'][] = ['coup', 'saut', 'second saut', 'explosion', 'glissade', 'retour']

/** Le coup qui finit quelqu'un pèse : après l'arrêt du choc, on le voit partir au ralenti, un court instant, et de plus près. Au temps du joueur. */
export class Pesee {
  private lequel: typeof UN = UN
  /** Temps depuis la fin de l'arrêt : négatif, il dure encore. */
  private depuis = Infinity
  private pres = 0
  private readonly ou = { x: 0, y: 0, z: 0 }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'coup de grâce') {
      this.lequel = evenement.dernier ? DERNIER : UN
      this.depuis = -evenement.arret
      Object.assign(this.ou, { x: evenement.x, y: evenement.y, z: evenement.z })
    } else if (REPART.includes(evenement.nom)) this.depuis = Infinity
  }

  /** Rend la vitesse du jeu, de 0 à 1. */
  avancer(camera: Camera, dt: number): number {
    this.depuis += dt
    const { lent, tient, revient, pres } = this.lequel
    const vient = this.depuis < tient
    this.pres = lisser(this.pres, vient ? pres : 0, vient ? VIENT : S_ELOIGNE, dt)
    camera.approcher(this.ou, this.pres)
    if (this.depuis < 0 || this.depuis > tient + revient) return 1
    return melanger(lent, 1, palier(tient, tient + revient, this.depuis))
  }
}
