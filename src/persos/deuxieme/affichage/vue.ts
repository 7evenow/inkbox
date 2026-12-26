import { Vue } from '../../../affichage/vue'
import type { Jeu } from '../simulation/jeu'

/** Ce que l'image montre d'elle, en plus de ce qu'elle montre de tous. */
export class VueDuDeuxieme extends Vue {
  /** De 0 à 1 : la force de son super saut, tant qu'Espace est gardé au sol. */
  arme = 0
  /** Où elle en est entre deux explosions de sa charge, de 0 à 1. */
  bouffee = 0
  /** Un pied posé sur le mur : où elle en est, de 0 à 1. Null : elle ne s'y appuie pas. */
  appuyee: number | null = null
  /** Ce qui lui reste de vol, de 0 à 1. */
  vol = 0

  override placer(jeu: Jeu, part: number): void {
    super.placer(jeu, part)
    const { pouvoirs } = jeu
    const { charge, vol } = pouvoirs.reglages
    this.arme = pouvoirs.charge
    this.bouffee = Math.min(1, pouvoirs.depuisBouffee / charge.cadence)
    this.appuyee = jeu.mouvement === 'charge murale' && pouvoirs.appui > 0 ? 1 - pouvoirs.appui / charge.appui : null
    this.vol = vol.duree > 0 ? Math.max(0, pouvoirs.resteDeVol / vol.duree) : 1
  }
}
