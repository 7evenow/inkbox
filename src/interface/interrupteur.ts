import { avecTouches, creer } from './elements'

/** Un morceau du panneau, qui sait se remettre à jour quand quelque chose a changé sans lui. */
export interface Morceau {
  readonly racine: HTMLElement
  montrer(): void
}

/** Un choix oui ou non. Une touche peut être dans son nom, entre crochets. */
export function interrupteur({ nom, lire, changer }: { nom: string; lire(): boolean; changer(oui: boolean): void }): Morceau {
  const racine = creer('button', { type: 'button', role: 'switch', class: 'interrupteur' }, creer('span', {}, ...avecTouches(nom)), creer('i', { 'aria-hidden': 'true' }))
  const montrer = () => racine.setAttribute('aria-checked', String(lire()))
  racine.addEventListener('click', () => {
    changer(!lire())
    montrer()
    racine.blur()
  })
  montrer()
  return { racine, montrer }
}
