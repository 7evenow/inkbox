import type { Qui } from '../affichage/perso'
import { Branchee, type Etat } from '../commandes/branchee'
import { trouver } from './elements'

/** Ce qu'il dit de la manette. Sans manette, rien : beaucoup jouent au clavier. */
const MANETTE: Record<Etat, string> = {
  aucune: '',
  lue: 'Manette prête.',
  inconnue: 'Ta manette est branchée, mais ce navigateur ne la reconnaît pas bien. Essaie avec Chrome ou Edge.',
  interdite: 'Cette page bloque les manettes. Ouvre le jeu dans un onglet à lui.',
}

/** Il regarde aussi souvent, en millisecondes. */
const GUET = 250

/** L'écran d'accueil : le chargement, puis le bouton pour jouer. */
export class Accueil {
  readonly racine = trouver('#accueil')
  private readonly barre = trouver('.chargement', this.racine)
  private readonly bouton = trouver<HTMLButtonElement>('#jouer')
  private readonly persos = trouver('.persos', this.racine)
  private readonly manette = trouver('.manette', this.racine)
  private readonly panne = trouver('.panne', this.racine)

  constructor() {
    // Une manette branchée, dès qu'on touche un de ses boutons : ses commandes remplacent celles du clavier.
    addEventListener('gamepadconnected', () => this.racine.classList.add('a-la-manette'))
    this.guetter(new Branchee())
  }

  /** Dit s'il voit la manette, tant que l'accueil est là. */
  private guetter(branchee: Branchee): void {
    branchee.lire()
    const texte = MANETTE[branchee.etat]
    if (this.manette.textContent !== texte) this.manette.textContent = texte
    if (!this.racine.classList.contains('parti')) setTimeout(() => this.guetter(branchee), GUET)
  }

  /** Les persos à choisir. Celui qui est choisi se montre aussitôt à côté. */
  proposerLesPersos(choisir: (qui: Qui) => void): void {
    this.persos.hidden = false
    for (const bouton of this.persos.querySelectorAll('button')) bouton.addEventListener('click', () => choisir(bouton.dataset.qui as Qui))
  }

  /** Marque celui qui est choisi. */
  montrerLePerso(qui: Qui): void {
    for (const bouton of this.persos.querySelectorAll('button')) bouton.setAttribute('aria-pressed', String(bouton.dataset.qui === qui))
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
