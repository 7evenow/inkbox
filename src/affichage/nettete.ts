/** Images mesurées avant chaque décision. */
const LOT = 45
/** Au-delà, l'image rame : moins de 48 par seconde. */
const TROP_LONG = 1 / 48
/** Une image plus longue vient d'un onglet caché ou d'un chargement, pas du dessin. */
const COUPURE = 0.25
const PAS = 0.82
const PLANCHER = 0.6

/**
 * Choisit la finesse du dessin : au plus net, tant que l'appareil suit.
 * Quand il ne suit plus, elle baisse un peu l'image plutôt que de la laisser ramer.
 */
export class Nettete {
  /** Pixels calculés par pixel de la page. */
  valeur: number
  private somme = 0
  private nombre = 0
  private lents = 0
  /** Durée moyenne avant la dernière baisse, pour savoir si elle a servi. */
  private avant = 0
  private figee = false

  constructor(
    private readonly depart: number,
    private readonly pixelsMax: number,
  ) {
    this.valeur = depart
  }

  /** Un écran plus grand demande plus de travail : on plafonne le nombre de pixels. */
  pour(largeur: number, hauteur: number): number {
    return Math.min(this.valeur, Math.sqrt(this.pixelsMax / Math.max(1, largeur * hauteur)))
  }

  /** À appeler à chaque image. Renvoie vrai quand la finesse vient de changer. */
  suivre(dt: number): boolean {
    if (this.figee || dt > COUPURE) return false
    this.somme += dt
    if (++this.nombre < LOT) return false
    const duree = this.somme / this.nombre
    this.somme = this.nombre = 0

    if (this.avant > 0 && duree > this.avant * 0.94) {
      // Baisser n'a rien changé : c'est l'écran qui est lent, pas le dessin.
      this.valeur = Math.min(this.depart, this.valeur / PAS)
      this.figee = true
      return true
    }
    this.avant = 0
    this.lents = duree > TROP_LONG ? this.lents + 1 : 0
    if (this.lents < 2 || this.valeur <= PLANCHER) return false
    this.avant = duree
    this.valeur = Math.max(PLANCHER, this.valeur * PAS)
    return true
  }
}
