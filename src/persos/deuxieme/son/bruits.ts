import type { Reglages } from '../../../reglages'
import type { Boucle } from '../../../son/atelier'
import { Bruits } from '../../../son/bruits'
import type { VueDuDeuxieme } from '../affichage/vue'
import type { Evenement } from '../simulation/evenements'

/** Là où ses mains la portent sans arrêt, la force de leur grondement. */
const GRONDE: Partial<Record<string, number>> = { charge: 0.5, 'charge murale': 0.5, vol: 0.5 }
/** Par-dessus, de petits coups étouffés, à un temps tiré entre ces deux-là, en secondes : jamais un rythme. */
const UN_TOUS_LES = [0.07, 0.24] as const

/**
 * Ses explosions sont sourdes : un coup grave dans le ventre, un souffle étouffé, un grondement qui roule. Rien d'aigu ne dure.
 * Celles qui la portent sans arrêt, en charge et en vol, sont un seul grondement où claquent des coups plus forts. Elles restent en dessous des autres.
 */
export class BruitsDuDeuxieme extends Bruits {
  private grondement: Boucle | null = null
  private prochain = 0

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    if (evenement.nom === 'coup') return this.fendre(evenement.coup.poids)
    if (evenement.nom === 'touché') return evenement.pare ? this.cogner(0.3, true) : this.cogner(evenement.coup.poids * (evenement.leger ? 0.5 : 1))
    if (evenement.nom === 'bloqué') return this.cogner(0.6, true)
    if (evenement.nom === 'contre') return this.cogner(0.95)
    if (evenement.nom === 'laissée') return this.grande(1.15)
    if (evenement.nom !== 'explosion') return
    const { genre, force } = evenement
    switch (genre) {
      case 'propulsion':
        return this.grande(1)
      case 'relance':
        return this.grande(0.85)
      case 'main':
        return this.grande(0.35 + 0.2 * force)
      case 'bond':
        return this.grande(0.55)
      case 'esquive':
        return this.grande(0.3 + 0.4 * force)
      case 'poing':
        return this.grande(0.7)
      case 'jet':
        return this.grande(0.9)
      case 'fracas':
      case 'talon':
      case 'encastre':
        this.grande(1.15)
        return this.gronder(1, 0.5)
      case 'décolle':
        return this.grande(1.05)
      case 'claque':
      case 'crâne':
      case 'détone':
        this.grande(1.3)
        return this.gronder(1.1, 0.55)
      case 'rebond':
        return this.grande(1.25)
      case 'départ':
      case 'frein':
      case 'appui':
      case 'bout':
        return this.grande(0.7)
      case 'super saut':
        this.grande(1.1 + 0.4 * force)
        return this.gronder(1.3, 0.5 + 0.3 * force)
      case 'charge':
      case 'mur':
      case 'vol':
        return this.petite(0.5 + 0.5 * force)
    }
  }

  override suivre(vue: VueDuDeuxieme, reglages: Reglages): void {
    super.suivre(vue, reglages)
    const { atelier } = this
    if (!atelier) return
    const force = vue.appuyee === null && (vue.mouvement !== 'vol' || vue.portee) ? (GRONDE[vue.mouvement] ?? 0) : 0
    this.grondement ??= atelier.boucle(0.5)
    this.grondement.regler(force * atelier.entre(0.8, 1.2), atelier.entre(85, 130))
    const { currentTime } = atelier.contexte
    if (force === 0 || currentTime < this.prochain) return
    this.prochain = currentTime + atelier.entre(...UN_TOUS_LES)
    this.petite(atelier.entre(0.16, 0.38), atelier.entre(-0.3, 0.3))
  }

  override fermer(): void {
    super.fermer()
    this.grondement?.arreter()
  }

  /** `taille` : 1 pour une propulsion. Plus grande, elle est plus grave et plus longue. */
  private grande(taille: number): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.92, 1.08) / taille ** 0.4
    const force = Math.min(1.15, taille)
    atelier.note({ de: 118 * ton, vers: 33 * ton, duree: 0.34 * taille, force: 0.62 * force })
    atelier.note({ de: 62 * ton, vers: 28 * ton, duree: 0.5 * taille, force: 0.34 * force })
    // La claque du début, vite étouffée.
    atelier.souffle({ de: 1500 * ton, vers: 240, duree: 0.09, force: 0.8 * force, filtre: 'lowpass', finesse: 0.5 })
    atelier.souffle({ de: 620 * ton, vers: 85, duree: 0.4 * taille, force: 0.95 * force, filtre: 'lowpass', finesse: 0.6 })
    this.gronder(0.75 * taille, 0.4 * force)
  }

  /** Son poing, ou sa jambe, fend l'air : plus c'est lourd, plus c'est grave. */
  private fendre(poids: number): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.9, 1.1) * (1.2 - 0.5 * poids)
    atelier.souffle({ de: 380 * ton, vers: 1150 * ton, duree: 0.12 + 0.05 * poids, force: 0.28 + 0.2 * poids, finesse: 0.8 })
  }

  /** De la viande et des os : un coup mat, très grave, avec un craquement sec au début. Sur une garde, plus court et plus creux. */
  private cogner(poids: number, creux = false): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.92, 1.08) * (1.15 - 0.35 * poids)
    const force = 0.6 + 0.4 * poids
    atelier.note({ de: (creux ? 210 : 165) * ton, vers: 38 * ton, duree: 0.13 + 0.13 * poids, force: 0.7 * force })
    atelier.souffle({ de: 900 * ton, vers: 130, duree: 0.1 + 0.08 * poids, force: 1.05 * force, filtre: 'lowpass', finesse: 0.6 })
    if (!creux) atelier.souffle({ de: 2600 * ton, vers: 900, duree: 0.035, force: 0.6 * force, finesse: 1.1 })
    if (poids > 0.8) this.gronder(0.5, 0.35)
  }

  private gronder(duree: number, force: number): void {
    this.atelier?.souffle({ de: 210, vers: 55, duree, force, retard: 0.05, filtre: 'lowpass', finesse: 0.7 })
  }

  private petite(taille: number, cote = 0): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.85, 1.15)
    const force = taille * atelier.entre(0.85, 1)
    atelier.note({ de: 92 * ton, vers: 42 * ton, duree: 0.13, force: 0.26 * force })
    atelier.souffle({ de: 430 * ton, vers: 95, duree: 0.17, force: 0.42 * force, filtre: 'lowpass', finesse: 0.6, cote })
  }
}
