import { Bruits } from '../../../son/bruits'
import type { Evenement } from '../simulation/evenements'

/**
 * Ses explosions sont sourdes : un coup grave dans le ventre, un souffle étouffé, un grondement qui roule. Rien d'aigu ne dure.
 * Celles qui se répètent, en charge et en vol, restent en dessous des autres, et ne sonnent jamais deux fois pareil.
 */
export class BruitsDuDeuxieme extends Bruits {
  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    if (evenement.nom === 'à court') this.toux()
    if (evenement.nom !== 'explosion') return
    const { genre, main, force } = evenement
    switch (genre) {
      case 'propulsion':
        return this.grande(1)
      case 'départ':
        return this.grande(0.7)
      case 'super saut':
        this.grande(1.1 + 0.4 * force)
        return this.gronder(1.3, 0.5 + 0.3 * force)
      case 'charge':
      case 'mur':
        return this.petite(1, main * 0.25)
      case 'vol':
        return this.petite(0.5, main * 0.2)
    }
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

  private gronder(duree: number, force: number): void {
    this.atelier?.souffle({ de: 210, vers: 55, duree, force, retard: 0.05, filtre: 'lowpass', finesse: 0.7 })
  }

  private petite(taille: number, cote: number): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.85, 1.15)
    const force = taille * atelier.entre(0.85, 1)
    atelier.note({ de: 92 * ton, vers: 42 * ton, duree: 0.13, force: 0.26 * force })
    atelier.souffle({ de: 430 * ton, vers: 95, duree: 0.17, force: 0.42 * force, filtre: 'lowpass', finesse: 0.6, cote })
  }

  /** Plus de propulsion : ses paumes toussent. */
  private toux(): void {
    const { atelier } = this
    if (!atelier) return
    atelier.souffle({ de: 380, vers: 150, duree: 0.08, force: 0.3, filtre: 'lowpass' })
    atelier.souffle({ de: 300, vers: 120, duree: 0.09, force: 0.22, retard: 0.09, filtre: 'lowpass' })
  }
}
