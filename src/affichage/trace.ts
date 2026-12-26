import type { ReleveDeSaut } from '../simulation/mesures'
import { construireDecor } from './decor'
import type { Loge } from './loge'

const PASTILLE = { forme: 'cylindre', rayon: 0.055, hauteur: 0.05, matiere: 'corail' } as const
/** Loin des numéros de la ville : chaque pastille garde ainsi son contour. */
const PREMIER_NUMERO = 50_000

/** Des pastilles laissées le long du dernier saut, pour voir ce qu'un réglage a changé. */
export class Trace {
  private readonly poser: ReturnType<Loge['ajouter']>
  private montre: ReleveDeSaut | null = null

  constructor(loge: Loge) {
    this.poser = loge.ajouter()
  }

  montrer(saut: ReleveDeSaut | null): void {
    if (saut === this.montre) return
    this.montre = saut
    this.poser(saut && construireDecor(pastilles(saut.trace), PREMIER_NUMERO))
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
