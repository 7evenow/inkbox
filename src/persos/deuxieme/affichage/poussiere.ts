import { Poussiere } from '../../../affichage/poussiere'
import type { Vue } from '../../../affichage/vue'

/** Dans son freinage, en secondes : de quand ses pieds mordent le sol à la fin de son blocage. */
const [MORD, FINI] = [0.1, 0.55]
/** Temps entre deux bouffées, et la vitesse à laquelle elle dérape pour sa poussière, même une fois bloquée. */
const [RYTHME, DERAPE] = [0.045, 6]

/** La poussière de tout le monde. Son freinage soulève celle du freinage de la base, dans le sens du dérapage, jusqu'à ce qu'elle se relève. */
export class PoussiereDuDeuxieme extends Poussiere {
  private bouffee = 0

  /** `depuis` : où en est son freinage. `poids` : à quel point il se voit. */
  deraper({ x, y, z, cap }: Vue, { depuis, poids }: { depuis: number; poids: number }, dt: number): void {
    this.bouffee = Math.max(0, this.bouffee - dt)
    if (depuis < MORD || depuis > FINI || this.bouffee > 0) return
    this.bouffee = RYTHME
    const vitesse = DERAPE * poids
    this.freinage({ x, y, z, vx: Math.sin(cap) * vitesse, vz: Math.cos(cap) * vitesse, vitesse })
  }
}
