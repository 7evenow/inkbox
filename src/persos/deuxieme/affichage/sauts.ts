/**
 * Ses quatre sauts faits dans Blender : sur place ou couru, court ou chargé. Chacun a ses phases,
 * et ce fichier dit laquelle jouer et à quelle image, d'après ce que fait le jeu. La hauteur vient du jeu.
 * Les images sont celles des fichiers Blender, à 60 par seconde.
 */
import type { Evenement } from '../simulation/evenements'
import type { VueDuDeuxieme } from './vue'

const IPS = 60
/** Au-dessus de cette vitesse, c'est un saut couru, en m/s. */
const COURU = 3
/** Sa charge se voit à partir d'ici : en dessous, c'est un appui bref. */
const VISIBLE = 0.15
/** Autour du sommet, la pose suit la vitesse verticale : plus ou moins tant de m/s. */
const [SOMMET, SOMMET_CHARGE] = [2.3, 4]
/** En tombant d'un bord sans avoir sauté, sa chute commence à cette vitesse, en m/s. */
const TOMBE = -6

const PLACE = ['depart', 'sommet', 'chute', 'reception'].map((phase) => `Saut place ${phase}`)
const CHARGE_PLACE = ['', ' tenue', ' explosion', ' sommet', ' chute', ' boucle', ' reception'].map((phase) => `Charge place${phase}`)
const ELAN = ['', ' bis'].flatMap((bis) => [
  ...['depart', 'sommet', 'chute', 'boucle', 'reception'].map((phase) => `Saut elan ${phase}${bis}`),
  ...['entree', 'tenue', 'explosion', 'montee', 'sommet', 'chute', 'boucle', 'reception'].map((phase) => `Charge elan ${phase}${bis}`),
])
export const GESTES_DE_SAUT: readonly string[] = [...PLACE, ...CHARGE_PLACE, ...ELAN]

/** Où en est la course à la reprise, de 0 à 1 : un quart de tour du sprint vaut 20 de ses 80 images. */
const REPRISE = { court: [0.2, 0.7], charge: [0.5, 0] } as const

/** Le pied qui pousse est celui que la course a devant elle. */
const autrePied = (phase: number): boolean => phase >= 0.25 && phase < 0.75

interface Saut {
  etape: 'charge' | 'air' | 'sol'
  elan: boolean
  charge: boolean
  bis: boolean
  /** Le temps passé dans cette étape, et depuis qu'elle tombe, en secondes. */
  t: number
  tombe: number
}

export interface Image {
  nom: string
  /** De 0 à 1. */
  place: number
  /** Le temps que met ce geste à remplacer le précédent, en secondes. */
  fondu: number
}

export class SautsNatifs {
  private saut: Saut | null = null
  /** La reprise de la course, à donner une fois le saut fini. */
  private reprise: number | null = null

  /** `duree` : celle d'un geste, en secondes. */
  constructor(private readonly duree: (nom: string) => number) {}

  get actif(): boolean {
    return this.saut !== null
  }

  oublier(): void {
    this.saut = this.reprise = null
  }

  /** `phase` : où en était sa course, de 0 à 1. */
  signal(evenement: Evenement, vue: VueDuDeuxieme, phase: number): void {
    if (evenement.nom === 'saut') {
      const elan = vue.vitesse >= COURU
      const bis = this.saut?.etape === 'charge' && this.saut.elan === elan ? this.saut.bis : elan && autrePied(phase)
      this.saut = { etape: 'air', elan, charge: evenement.genre === 'super', bis, t: 0, tombe: 0 }
    } else if (evenement.nom === 'reception') {
      if (this.saut?.etape !== 'air') return
      if (evenement.amortie) this.saut = null
      else this.saut = { ...this.saut, etape: 'sol', t: 0 }
    } else if (evenement.nom === 'second saut' || evenement.nom === 'rebond' || evenement.nom === 'lancer' || evenement.nom === 'retour') this.oublier()
    else if (evenement.nom === 'explosion' && evenement.genre !== 'super saut' && evenement.genre !== 'jet') this.oublier()
  }

  /** La course à reprendre, si un saut vient de finir. */
  finir(): number | null {
    const { reprise } = this
    this.reprise = null
    return reprise
  }

  /** L'image à montrer, ou rien si aucun saut n'est en cours. `phase` : où en est sa course. */
  jouer(vue: VueDuDeuxieme, dt: number, phase: number): Image | null {
    this.suivre(vue, dt, phase)
    const { saut } = this
    if (!saut) return null
    if (saut.etape === 'charge') return this.seCharger(saut)
    if (saut.etape === 'air') return this.voler(saut, vue)
    return this.atterrir(saut, vue)
  }

  private suivre(vue: VueDuDeuxieme, dt: number, phase: number): void {
    const { saut } = this
    if (saut) saut.t += dt
    if (vue.auSol && vue.arme > VISIBLE) {
      if (saut?.etape !== 'charge') {
        const elan = vue.vitesse >= COURU
        this.saut = { etape: 'charge', elan, charge: true, bis: elan && autrePied(phase), t: 0, tombe: 0 }
      }
    } else if (saut?.etape === 'charge' && vue.auSol) this.saut = null
    else if (!saut && !vue.auSol && vue.vy < TOMBE) this.saut = { etape: 'air', elan: vue.vitesse >= COURU, charge: false, bis: false, t: 1, tombe: 0 }
    if (this.saut?.etape === 'air' && vue.vy <= -(this.saut.charge ? SOMMET_CHARGE : SOMMET)) this.saut.tombe += dt
  }

  private nom(saut: Saut, phase: string): string {
    if (!saut.elan) return saut.charge ? `Charge place${phase && ` ${phase}`}` : `Saut place ${phase}`
    return `${saut.charge ? 'Charge' : 'Saut'} elan ${phase}${saut.bis ? ' bis' : ''}`
  }

  /** L'image `image` du geste, ou la dernière s'il est plus court. */
  private image(nom: string, image: number, fondu = 0.05): Image {
    return { nom, place: Math.max(0, Math.min(0.999, image / IPS / this.duree(nom))), fondu }
  }

  /** Une entrée jouée une fois, puis sa boucle. */
  private puis(entree: string, boucle: string, t: number): Image {
    const fin = this.duree(entree)
    if (t < fin) return this.image(entree, t * IPS, 0.1)
    return { nom: boucle, place: ((t - fin) / this.duree(boucle)) % 1, fondu: 0.05 }
  }

  private seCharger(saut: Saut): Image {
    return saut.elan ? this.puis(this.nom(saut, 'entree'), this.nom(saut, 'tenue'), saut.t) : this.puis(this.nom(saut, ''), this.nom(saut, 'tenue'), saut.t)
  }

  private voler(saut: Saut, vue: VueDuDeuxieme): Image {
    const seuil = saut.charge ? SOMMET_CHARGE : SOMMET
    const images = saut.t * IPS
    if (vue.vy > seuil) {
      // Elle quitte le sol tout de suite : l'appui qui précède le décollage, dans Blender, ne se joue pas.
      if (saut.elan && !saut.charge) return this.image(this.nom(saut, 'depart'), 10 + images, 4 / IPS)
      if (saut.elan) {
        const explosion = this.nom(saut, 'explosion')
        return saut.t < this.duree(explosion) ? this.image(explosion, images, 4 / IPS) : this.image(this.nom(saut, 'montee'), (saut.t - this.duree(explosion)) * IPS)
      }
      if (saut.charge) return this.image(this.nom(saut, 'explosion'), 1 + images, 4 / IPS)
      return this.image(this.nom(saut, 'depart'), 22 + images * 1.45, 4 / IPS)
    }
    const sommet = this.nom(saut, 'sommet')
    if (vue.vy > -seuil && saut.tombe === 0) return this.image(sommet, ((seuil - vue.vy) / (2 * seuil)) * this.duree(sommet) * IPS, 0.08)
    const chute = this.nom(saut, 'chute')
    if (!saut.elan && !saut.charge) {
      // Une seule animation : son entrée, puis elle tourne des images 7 à 37.
      const f = saut.tombe * IPS
      return this.image(chute, f <= 37 ? f : 7 + ((f - 7) % 30), 0.08)
    }
    return this.puis(chute, this.nom(saut, 'boucle'), saut.tombe)
  }

  private atterrir(saut: Saut, vue: VueDuDeuxieme): Image | null {
    const nom = this.nom(saut, 'reception')
    // Elle repart en courant : sa réception sur place lui laisse aussitôt la main, la courue un peu avant sa fin.
    const coupee = vue.force > 0 && !saut.elan && saut.t > 0.1
    const fin = saut.elan && !saut.charge && vue.force > 0 ? 16 / IPS : this.duree(nom)
    if (coupee || saut.t >= fin || !vue.auSol) {
      if (saut.elan) this.reprise = REPRISE[saut.charge ? 'charge' : 'court'][saut.bis ? 1 : 0]
      this.saut = null
      return null
    }
    return this.image(nom, saut.t * IPS, 4 / IPS)
  }
}
