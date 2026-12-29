import type { Evenement } from '../simulation/evenements'
import { creer } from './elements'

/** Elle reste à l'écran ce temps-là, en millisecondes. */
const RESTE = 3600

/** Une bonne nouvelle, en haut de l'écran : la même pour tous les persos. */
export class Annonce {
  private readonly titre = creer('b')
  private readonly suite = creer('span')
  private readonly racine = creer('div', { id: 'annonce', role: 'status' }, this.titre, this.suite)
  private fin = 0

  /** Elle va autour de `page`, que chaque perso garde pour son HUD. */
  constructor(page: HTMLElement) {
    page.after(this.racine)
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'boss phase') return evenement.derniere ? this.dire('Il se replie', 'La suite arrive bientôt') : evenement.phase === 1 ? this.dire('Phase 2', 'Il sort ses tentacules') : this.dire('Phase 3', 'Plus aucune retenue')
    if (evenement.nom !== 'libéré') return
    const { combien, total } = evenement
    this.dire('Coin de rue libéré', combien === total ? 'Ils ne tiennent plus rien ici' : `${combien} sur ${total}`)
  }

  private dire(titre: string, suite: string): void {
    this.titre.textContent = titre
    this.suite.textContent = suite
    this.racine.classList.add('visible')
    clearTimeout(this.fin)
    this.fin = window.setTimeout(() => this.racine.classList.remove('visible'), RESTE)
  }
}
