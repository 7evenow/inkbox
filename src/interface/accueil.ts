import { trouver } from './elements'

/** L'écran d'accueil : le chargement, puis le bouton pour jouer. */
export class Accueil {
  readonly racine = trouver('#accueil')
  private readonly barre = trouver('.chargement', this.racine)
  private readonly bouton = trouver<HTMLButtonElement>('#jouer')
  private readonly panne = trouver('.panne', this.racine)

  constructor() {
    // Une manette branchée, dès qu'on touche un de ses boutons : ses commandes remplacent celles du clavier.
    addEventListener('gamepadconnected', () => this.racine.classList.add('a-la-manette'))
  }

  /** Tout est prêt : attend que le joueur se lance. */
  proposer(jouer: () => void): void {
    this.barre.hidden = true
    this.bouton.hidden = false
    this.bouton.focus({ preventScroll: true })
    this.bouton.addEventListener(
      'click',
      () => {
        this.bouton.blur()
        this.racine.classList.add('parti')
        this.racine.inert = true
        jouer()
      },
      { once: true },
    )
  }

  /** Le jeu ne peut pas démarrer : dit pourquoi, et propose de réessayer. */
  echouer(raison: string): void {
    this.barre.hidden = this.bouton.hidden = true
    this.panne.hidden = false
    trouver('span', this.panne).textContent = raison
    trouver('button', this.panne).addEventListener('click', () => location.reload())
  }
}
