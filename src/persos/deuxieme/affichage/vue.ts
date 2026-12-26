import { Vue } from '../../../affichage/vue'
import { type Bord, chercherUnBord } from '../simulation/bord'
import type { Jeu } from '../simulation/jeu'

/** Ce que l'image montre d'elle, en plus de ce qu'elle montre de tous. */
export class VueDuDeuxieme extends Vue {
  /** De 0 à 1 : la force de son super saut, tant qu'Espace est gardé au sol. */
  arme = 0
  /** Où elle en est entre deux explosions de sa charge, de 0 à 1, et la main d'où est partie la dernière : 1 la gauche, -1 la droite. */
  bouffee = 0
  main: -1 | 1 = 1
  /** Un pied posé sur le mur : où elle en est, de 0 à 1. Null : elle ne s'y appuie pas. */
  appuyee: number | null = null
  /** Ce qui lui reste de vol, de 0 à 1. */
  vol = 0
  /** Le bord où l'enverrait sa propulsion, ou celui où elle vole. `duree` et `reste` : le temps de ce vol, et ce qu'il en reste. `relance` : ce qu'il en restera quand une autre explosion la relancera, ou 0. Null si elle n'est pas partie. */
  vise: Bord | null = null
  duree: number | null = null
  reste: number | null = null
  relance = 0
  /** Le dernier bord qu'elle a touché. */
  bordTouche: Bord | null = null
  /** Une explosion la tient avant de la jeter : où elle en est, de 0 à 1. Null : aucune. */
  frappe: number | null = null
  /** Espace est tombé au bon moment : elle en repartira. */
  retenu = false
  /** De 0 à 1 : sa propulsion est prête à 1. Et ce qu'il lui reste d'explosions sans cible. */
  recharge = 1
  boosts = 0

  override placer(jeu: Jeu, part: number): void {
    super.placer(jeu, part)
    const { pouvoirs } = jeu
    const { charge, vol } = pouvoirs.reglages
    this.arme = pouvoirs.charge
    this.bouffee = Math.min(1, pouvoirs.depuisBouffee / charge.cadence)
    this.main = pouvoirs.main
    this.appuyee = jeu.mouvement === 'charge murale' && pouvoirs.appui > 0 ? 1 - pouvoirs.appui / charge.appui : null
    const { elan, frappe } = pouvoirs
    this.vise = elan?.bord ?? (jeu.mouvement === 'rebond' ? null : chercherUnBord(jeu))
    this.duree = elan && elan.duree
    this.reste = elan && elan.reste
    this.relance = elan ? elan.relance : 0
    this.bordTouche = pouvoirs.bordTouche
    this.frappe = frappe && frappe.duree > 0 ? Math.min(1, 1 - frappe.reste / frappe.duree) : null
    this.retenu = elan?.pret === true
    this.recharge = elan ? 1 : pouvoirs.recharge
    this.boosts = pouvoirs.boosts
    this.vol = vol.duree > 0 ? Math.max(0, pouvoirs.resteDeVol / vol.duree) : 1
  }
}
