import { Vue } from '../../../affichage/vue'
import type { Jeu } from '../simulation/jeu'

/** Ce que l'image montre d'elle, en plus de ce qu'elle montre de tous. */
export class VueDuDeuxieme extends Vue {
  /** De 0 à 1 : la force de son super saut, tant qu'Espace est gardé au sol. */
  arme = 0
  /** Où elle en est entre deux explosions de sa charge, de 0 à 1, et la main de la dernière : 1 la gauche, -1 la droite. */
  bouffee = 0
  main: -1 | 1 = 1
  /** Les propulsions prêtes, sur combien, et ce qui lui reste de vol, de 0 à 1. */
  explosions = 0
  reserve = 0
  vol = 0

  override placer(jeu: Jeu, part: number): void {
    super.placer(jeu, part)
    const { pouvoirs } = jeu
    const { charge, propulsion, vol } = pouvoirs.reglages
    this.arme = pouvoirs.charge
    this.bouffee = Math.min(1, pouvoirs.depuisBouffee / charge.cadence)
    this.main = pouvoirs.main
    this.explosions = pouvoirs.explosions
    this.reserve = propulsion.nombre
    this.vol = vol.duree > 0 ? Math.max(0, pouvoirs.resteDeVol / vol.duree) : 1
  }
}
