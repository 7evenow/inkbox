/** Images mesurées avant chaque décision. */
const LOT = 45
/** Au-delà, l'image rame : moins de 52 par seconde. En dessous de l'autre, elle suit : plus de 57. */
const [TROP_LONG, FLUIDE] = [1 / 52, 1 / 57]
/** Une image plus longue vient d'un onglet caché ou d'un chargement, pas du dessin. */
const COUPURE = 0.25
const PAS = 0.82
/** Il faut autant de baisses sans effet pour en conclure que l'écran est lent : une seule peut ne pas suffire à passer de 30 à 60. */
const ESSAIS = 3
/** Lots fluides avant d'essayer de remonter. Ce délai double à chaque essai raté, jusqu'à la limite. */
const [PATIENCE, PATIENCE_MAX] = [8, 128]

/**
 * Choisit la finesse du dessin : au plus net, tant que l'appareil suit.
 * Quand il ne suit plus, elle baisse un peu l'image plutôt que de la laisser ramer. Quand il a de nouveau de la marge, elle remonte.
 */
export class Nettete {
  /** Pixels calculés par pixel de la page. */
  valeur: number
  /** Le plus net que cet écran permet, une fois le nombre de pixels plafonné. */
  private depart: number
  /** Pas plus de points que ça en hauteur, quelle que soit la largeur de l'écran. */
  hauteurMax = Infinity
  private somme = 0
  private nombre = 0
  private lents = 0
  private fluides = 0
  private patience = PATIENCE
  /** La dernière décision était une remontée : si ça rame, elle était de trop. */
  private remontee = false
  /** Finesse et durée avant une série de baisses, pour savoir si elles ont servi. */
  private avant: { valeur: number; duree: number; essais: number } | null = null
  /** Durée d'une image sur un écran lent, où baisser ne sert à rien. */
  private lenteur = 0

  constructor(
    private readonly ideal: number,
    private readonly pixelsMax: number,
    /** Jamais moins net que ça : en dessous d'un point par point d'écran, les contours s'effacent. */
    private readonly plancher = 0.6,
  ) {
    this.valeur = this.depart = ideal
  }

  /** Un écran plus grand demande plus de travail : on plafonne le nombre de pixels. */
  pour(largeur: number, hauteur: number): number {
    const depart = Math.min(this.ideal, Math.sqrt(this.pixelsMax / Math.max(1, largeur * hauteur)), this.hauteurMax / Math.max(1, hauteur))
    // Au plus net, elle le reste quand la fenêtre change de taille. Sinon, une baisse part de ce qui se voit vraiment.
    this.valeur = this.valeur >= this.depart ? depart : Math.min(this.valeur, depart)
    this.depart = depart
    return this.valeur
  }

  /** À appeler à chaque image. Renvoie vrai quand la finesse vient de changer. */
  suivre(dt: number): boolean {
    if (dt > COUPURE) return false
    this.somme += dt
    if (++this.nombre < LOT) return false
    const duree = this.somme / this.nombre
    this.somme = this.nombre = 0
    return this.decider(duree)
  }

  private decider(duree: number): boolean {
    // Un écran lent ne se corrige pas. Mais s'il devient plus lent encore, c'est le dessin.
    if (this.lenteur > 0 && duree < this.lenteur * 1.2 && duree > TROP_LONG) return false
    this.lenteur = 0

    const { avant } = this
    if (avant && duree < avant.duree * 0.94) this.avant = null
    else if (avant && avant.essais >= ESSAIS) {
      this.lenteur = duree
      this.avant = null
      return this.passer(avant.valeur)
    }

    if (duree <= TROP_LONG) {
      this.lents = 0
      this.fluides = duree < FLUIDE ? this.fluides + 1 : 0
      if (this.remontee && this.fluides >= 2) this.remontee = false
      if (this.valeur >= this.depart || this.fluides < this.patience) return false
      this.remontee = true
      return this.passer(Math.min(this.depart, this.valeur / PAS))
    }

    this.fluides = 0
    if (++this.lents < 2 && !this.avant && !this.remontee) return false
    if (this.valeur <= this.plancher) return false
    if (this.remontee) {
      this.patience = Math.min(PATIENCE_MAX, this.patience * 2)
      this.remontee = false
    } else this.avant = { ...(this.avant ?? { valeur: this.valeur, duree }), essais: (this.avant?.essais ?? 0) + 1 }
    return this.passer(Math.max(this.plancher, this.valeur * PAS))
  }

  private passer(valeur: number): boolean {
    this.lents = this.fluides = 0
    const change = valeur !== this.valeur
    this.valeur = valeur
    return change
  }
}
