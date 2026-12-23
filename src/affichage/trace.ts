import type { ReleveDeSaut } from '../simulation/mesures'
import { dessinerElements } from './decor'
import type { Rendu } from './rendu'

const PASTILLE = { forme: 'cylindre', rayon: 0.055, hauteur: 0.05, matiere: 'corail' } as const
/** Loin des numéros de la ville : chaque pastille garde ainsi son contour. */
const PREMIER_NUMERO = 50_000

/** Des pastilles laissées le long du dernier saut, pour voir ce qu'un réglage a changé. */
export class Trace {
  private readonly poser: ReturnType<Rendu['ajouter']>
  private montre: ReleveDeSaut | null = null

  constructor(rendu: Rendu) {
    this.poser = rendu.ajouter()
  }

  montrer(saut: ReleveDeSaut | null): void {
    if (saut === this.montre) return
    this.montre = saut
    this.poser(saut && dessinerElements(pastilles(saut.trace), PREMIER_NUMERO, () => 0))
  }
}

function pastilles(trace: readonly number[]) {
  return Array.from({ length: trace.length / 3 }, (_, i) => ({
    ...PASTILLE,
    x: trace[i * 3]!,
    y: trace[i * 3 + 1]! + 0.02,
    z: trace[i * 3 + 2]!,
  }))
}
