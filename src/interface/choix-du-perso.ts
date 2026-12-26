import { creer } from './elements'
import type { Morceau } from './interrupteur'

/** Un bouton par perso. Il y en a sur l'accueil, et dans le panneau de réglages. `Q` : les persos qui existent. */
export class ChoixDuPerso<Q extends string> implements Morceau {
  readonly racine: HTMLElement
  private readonly boutons: readonly HTMLButtonElement[]

  /** `noms` : pour chaque perso, ce qui s'écrit sur son bouton. `lequel` : celui qui est en jeu. */
  constructor(
    noms: Readonly<Record<Q, string>>,
    private readonly lequel: () => Q,
    choisir: (qui: Q) => void,
  ) {
    this.boutons = (Object.keys(noms) as Q[]).map((qui) => {
      const bouton = creer('button', { type: 'button', 'data-qui': qui }, noms[qui])
      bouton.addEventListener('click', () => {
        choisir(qui)
        bouton.blur()
      })
      return bouton
    })
    this.racine = creer('div', { class: 'persos', role: 'group', 'aria-label': 'Ton perso' }, ...this.boutons)
    this.montrer()
  }

  montrer(): void {
    for (const bouton of this.boutons) bouton.setAttribute('aria-pressed', String(bouton.dataset.qui === this.lequel()))
  }
}
