import { approcher } from '../../../commun/maths'
import type { Main } from './bras'
import { type CorpsDuPremier, SANS_ENCRE } from './corps'

/** L'encre grimpe sur une manche à cette vitesse, puis redescend, en m/s. */
const [GRIMPE, REDESCEND] = [2, 1.1]
/** Où se lit chaque main dans `uManche`. */
const COTES = [['x', 'G'], ['y', 'D']] as const

/** Quand il se sert de son pouvoir, l'encre couvre sa main et grimpe sur sa manche. Chaque pouvoir dit jusqu'où, à chaque image. */
export class Manches {
  private readonly voulu = { G: SANS_ENCRE, D: SANS_ENCRE }
  private vite = GRIMPE

  constructor(private readonly perso: CorpsDuPremier) {}

  /** `hauteur` : en mètres depuis le poignet, vers le coude. `vite` : elle y grimpe à cette vitesse, en m/s. */
  couvrir(main: Main, hauteur: number, vite = GRIMPE): void {
    this.vite = Math.max(this.vite, vite)
    this.voulu[main] = Math.max(this.voulu[main], hauteur)
  }

  /** À appeler après tous les pouvoirs. */
  avancer(dt: number): void {
    const { uManche, uCoule } = this.perso.uniformes
    uCoule.value += dt
    for (const [axe, main] of COTES) {
      const ici = uManche.value[axe]
      const but = this.voulu[main]
      uManche.value[axe] = approcher(ici, but, (but > ici ? this.vite : REDESCEND) * dt)
      this.voulu[main] = SANS_ENCRE
    }
    this.vite = GRIMPE
  }

  effacer(): void {
    this.perso.uniformes.uManche.value.set(SANS_ENCRE, SANS_ENCRE)
  }
}
