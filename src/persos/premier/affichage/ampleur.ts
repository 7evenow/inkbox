import type * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import { palier } from '../../../commun/maths'
import type { Main } from './bras'

/** Ce qui grossit au bout de chaque membre, et de combien, en plus de sa taille : un os, puis celui qui en part. */
const GROSSIT = {
  main: [['avantbras', 0.22], ['main', 0.34]],
  coude: [['avantbras', 0.26]],
  pied: [['mollet', 0.16], ['pied', 0.4]],
  genou: [['mollet', 0.24]],
} as const
export type Grossissant = keyof typeof GROSSIT
/** Il grossit pendant cette part du geste, juste avant de toucher, puis reprend sa taille en celle-là. */
const [AVANT, APRES] = [0.12, 0.16]
const COTES: readonly Main[] = ['G', 'D']

/** Juste avant de toucher, le poing ou le pied qui frappe grossit, comme dessiné en gros plan : même de dos, à pleine vitesse, on voit d'où part le coup. */
export class Ampleur {
  private readonly os: readonly { membre: Grossissant; cote: Main; os: THREE.Object3D; plus: number }[]

  constructor(perso: Perso) {
    this.os = (Object.keys(GROSSIT) as Grossissant[]).flatMap((membre) =>
      COTES.flatMap((cote) => GROSSIT[membre].map(([nom, plus]) => ({ membre, cote, os: perso.os(nom + cote), plus }))),
    )
  }

  /** `membre` et `cotes` : ce qui frappe. `contacts` : les moments où ça touche. `force` : 1, comme d'habitude. */
  avancer(membre: Grossissant | null, cotes: string, contacts: readonly number[], place: number, force: number): void {
    const gros = membre ? force * Math.max(...contacts.map((a) => palier(a - AVANT, a, place) ** 3 * (1 - palier(a, a + APRES, place)))) : 0
    for (const { os } of this.os) os.scale.setScalar(1)
    if (gros <= 0) return
    for (const un of this.os) {
      if (un.membre !== membre || !cotes.includes(un.cote)) continue
      un.os.scale.setScalar(1 + un.plus * gros)
      un.os.updateMatrixWorld(true)
    }
  }
}
