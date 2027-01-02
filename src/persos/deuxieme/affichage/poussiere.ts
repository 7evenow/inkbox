import { Poussiere } from '../../../affichage/poussiere'
import { melanger } from '../../../commun/maths'
import type { Vue } from '../../../affichage/vue'
import type { VueDuDeuxieme } from './vue'

/** Dans son freinage, en secondes : de quand ses pieds mordent le sol à la fin de son blocage. */
const [MORD, FINI] = [0.1, 0.55]
/** Temps entre deux bouffées, et la vitesse à laquelle elle dérape pour sa poussière, même une fois bloquée. */
const [RYTHME, DERAPE] = [0.045, 6]

/** Quand elle tourne pour charger : le temps entre deux anneaux, au début puis à fond, en secondes. */
const ANNEAUX = [0.34, 0.2] as const

/** La poussière de tout le monde. Son freinage soulève celle du freinage de la base, dans le sens du dérapage, jusqu'à ce qu'elle se relève. */
export class PoussiereDuDeuxieme extends Poussiere {
  private bouffee = 0

  /** Elle esquive en glissant sur ses pieds : ils raclent là où ils vont, pas derrière son dos. */
  protected override frotter(vue: VueDuDeuxieme): void {
    if (vue.racle && vue.esquive) this.freinage(vue)
    else super.frotter(vue)
  }

  /** Elle tourne sur place : un petit anneau s'ouvre au ras du sol, de plus en plus souvent. `force` : de 0 à 1. */
  tournoyer({ x, y, z, auSol, retombeDans }: VueDuDeuxieme, force: number, dt: number): void {
    this.bouffee = Math.max(0, this.bouffee - dt)
    if (force < 0.3 || this.bouffee > 0 || (!auSol && retombeDans > 0.35)) return
    this.bouffee = melanger(...ANNEAUX, force)
    this.couronne({ x, y, z }, 6, 1.6 + 1.4 * force, 0.05 + 0.03 * force, 0.28)
  }

  /** `depuis` : où en est son freinage. `poids` : à quel point il se voit. */
  deraper({ x, y, z, cap }: Vue, { depuis, poids }: { depuis: number; poids: number }, dt: number): void {
    this.bouffee = Math.max(0, this.bouffee - dt)
    if (depuis < MORD || depuis > FINI || this.bouffee > 0) return
    this.bouffee = RYTHME
    const vitesse = DERAPE * poids
    this.freinage({ x, y, z, vx: Math.sin(cap) * vitesse, vz: Math.cos(cap) * vitesse, vitesse })
  }
}
