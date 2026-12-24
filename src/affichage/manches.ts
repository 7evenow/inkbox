import { approcher } from '../commun/maths'
import { SANS_ENCRE, uniformesFondu } from './perso'

/** L'encre grimpe sur une manche en ce temps-là, puis redescend. En secondes. */
const [GRIMPE, REDESCEND] = [0.3, 0.55]
const COTES = [['x', 'G'], ['y', 'D']] as const

/** Quand il se sert de son pouvoir, l'encre couvre sa main et grimpe sur sa manche. Chaque pouvoir dit jusqu'où, à chaque image. */
export class Manches {
  private readonly voulu = { G: SANS_ENCRE, D: SANS_ENCRE }

  /** `hauteur` : en mètres depuis le poignet, vers le coude. */
  couvrir(main: 'G' | 'D', hauteur: number): void {
    this.voulu[main] = Math.max(this.voulu[main], hauteur)
  }

  /** À appeler après tous les pouvoirs. */
  avancer(dt: number): void {
    const { uManche, uCoule } = uniformesFondu
    uCoule.value += dt
    for (const [axe, main] of COTES) {
      const ici = uManche.value[axe]
      const but = this.voulu[main]
      uManche.value[axe] = approcher(ici, but, (0.6 * dt) / (but > ici ? GRIMPE : REDESCEND))
      this.voulu[main] = SANS_ENCRE
    }
  }

  effacer(): void {
    uniformesFondu.uManche.value.set(SANS_ENCRE, SANS_ENCRE)
  }
}
