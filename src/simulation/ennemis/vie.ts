import type { Arme } from '../../ville/elements'
import type { Effet } from '../adversaires/effets'

/**
 * La vie cachée de quelqu'un de la bande : personne ne la voit, mais c'est elle qui décide quand il tombe pour de bon.
 * Un coup normal en prend 1. Une suite et sa fin en prennent un peu plus de 6 : de quoi en battre un, sauf ceux qui se battent à mains nues, bien plus solides.
 */
export const VIE: Readonly<Record<Arme, number>> = { couteau: 5, 'poing américain': 6, tuyau: 6, batte: 6, poings: 11 }
/** Un petit coup d'une rafale, un coup fort, une fin d'enchaînement, et ce qui le renverse sans l'achever. */
const [PETIT, FORT, FIN, RENVERSE] = [0.4, 1.5, 3, 1.5]
/** Sans défense, il prend tant de fois plus. */
export const A_DECOUVERT = 2

/** Ce coup-là l'envoie au sol. */
export const estUneFin = (effet: Effet): boolean => (effet.genre === 'projette' || effet.genre === 'fauche') && !effet.releve

export function cout(effet: Effet): number {
  switch (effet.genre) {
    // Coupé en deux, ou réduit en encre : il n'y a plus rien à compter.
    case 'fend':
    case 'eclate':
      return Infinity
    case 'tranche':
      return FIN
    case 'projette':
    case 'fauche':
      return effet.releve ? RENVERSE : FIN
    case 'encaisse':
      return effet.reaction === 'secousse' ? PETIT : effet.reaction === 'fort' ? FORT : 1
    case 'suspend':
      return 1
  }
}
