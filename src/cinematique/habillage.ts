import { creer } from '../interface/elements'
import type { Qui } from './balade'

/** Ce qu'une cinématique ajoute à la page : les bandes noires, les sous-titres, le fondu au noir, et comment la passer. */
export class Habillage {
  private readonly texte = creer('p', { class: 'replique' })
  private readonly noir = creer('div', { class: 'noir' })
  private readonly passer = creer('p', { class: 'passer' }, 'Start ou Tab : passer')
  private readonly racine = creer('div', { id: 'cinema', 'aria-live': 'polite' }, creer('i', { class: 'haut' }), creer('i', { class: 'bas' }), this.texte, this.passer, this.noir)

  constructor() {
    document.body.append(this.racine)
    document.documentElement.classList.add('en-cinema')
  }

  /** `bandes` : les bandes noires sont là. `invite` : on rappelle comment passer. */
  montrer({ replique, noir, bandes, invite }: { replique: { qui: Qui; texte: string } | null; noir: number; bandes: boolean; invite: boolean }): void {
    const texte = replique?.texte ?? ''
    if (this.texte.textContent !== texte) this.texte.textContent = texte
    this.texte.dataset.qui = replique?.qui ?? ''
    this.noir.style.opacity = noir.toFixed(3)
    this.racine.classList.toggle('bandes', bandes)
    this.passer.classList.toggle('visible', invite)
  }

  fermer(): void {
    this.racine.remove()
    document.documentElement.classList.remove('en-cinema')
  }
}
