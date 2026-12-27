import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { Sillage } from '../../../affichage/sillage'
import { palier } from '../../../commun/maths'
import type { Coup, Membre } from '../simulation/combat/coups'
import type { VueDuDeuxieme } from './vue'

/** Pour chaque membre : l'os au bout et celui d'où il part, de combien le trait le dépasse, en mètres, et ce qui grossit, de combien en plus de sa taille. */
const MEMBRES: Readonly<Record<Membre, { bout: string; racine: string; depasse: number; grossit: readonly (readonly [os: string, plus: number])[] }>> = {
  main: { bout: 'main', racine: 'avantbras', depasse: 0.08, grossit: [['avantbras', 0.42], ['main', 0.75]] },
  coude: { bout: 'avantbras', racine: 'bras', depasse: 0.05, grossit: [['avantbras', 0.5]] },
  tete: { bout: 'tete', racine: 'torse', depasse: 0.24, grossit: [['tete', 0.18]] },
  pied: { bout: 'pied', racine: 'mollet', depasse: 0.04, grossit: [['mollet', 0.2], ['pied', 0.46]] },
  genou: { bout: 'mollet', racine: 'cuisse', depasse: 0.05, grossit: [['mollet', 0.3]] },
}
/** Ces os-là n'ont pas de côté. */
const AU_MILIEU = ['tete', 'torse']
const COTES = ['G', 'D'] as const
/** Il grossit pendant cette part du geste, juste avant de toucher, puis reprend sa taille en celle-là. */
const [AVANT, APRES] = [0.12, 0.16]
/** Il laisse son trait de cette part du geste avant de toucher à celle-ci après. */
const TRAIT = [0.2, 0.13] as const
/** Dans une scène, plus longue que ça, chacun de ses coups a autant de temps que s'il était seul : celui d'un geste de cette durée-ci. En secondes. */
const [SCENE, SEUL] = [1.3, 0.55]
/** La largeur du trait, du coup le plus léger au plus lourd. */
const LARGE = [0.7, 1.3] as const
/** Un trait clair bordé de l'orange de ses poignets : son noir se perdrait sur ses manches. */
const ORANGE = 3

/** Ce qui frappe grossit comme dessiné en gros plan, et laisse un coup de pinceau dans l'air : on lit d'où part le coup, même à pleine vitesse. */
export class Frappes {
  private readonly traits: Readonly<Record<'G' | 'D', Sillage>>

  constructor(
    loge: Loge,
    private readonly corps: Perso,
  ) {
    this.traits = { G: new Sillage(loge), D: new Sillage(loge) }
  }

  effacer(): void {
    for (const cote of COTES) this.traits[cote].effacer()
  }

  /** Une fois sa pose choisie. */
  avancer({ coup }: VueDuDeuxieme, dt: number): void {
    for (const { grossit } of Object.values(MEMBRES)) for (const [os] of grossit) for (const cote of COTES) this.os(os, cote).scale.setScalar(1)
    const part = coup && coup.geste.duree > SCENE ? SEUL / coup.geste.duree : 1
    for (const cote of COTES) {
      const touches = coup ? lesTouches(coup.geste, cote === (coup.aGauche ? 'G' : 'D')) : []
      for (const { membre, a } of touches) this.grossir(membre, cote, a, coup!.place, part)
      const trace = touches.find(({ a }) => coup!.place > a - TRAIT[0] * part && coup!.place < a + TRAIT[1] * part)
      if (trace) this.prendre(trace.membre, cote)
      this.traits[cote].avancer(trace ? BOUT : null, LONG, trace ? LARGE[0] + (LARGE[1] - LARGE[0]) * coup!.geste.poids : 0, dt, ORANGE)
    }
  }

  private os(nom: string, cote: 'G' | 'D'): THREE.Object3D {
    return this.corps.os(AU_MILIEU.includes(nom) ? nom : nom + cote)
  }

  /** `part` : ce que vaut ici une part de geste. */
  private grossir(membre: Membre, cote: 'G' | 'D', touche: number, place: number, part: number): void {
    const gros = palier(touche - AVANT * part, touche, place) ** 3 * (1 - palier(touche, touche + APRES * part, place))
    if (gros <= 0) return
    for (const [nom, plus] of MEMBRES[membre].grossit) {
      const os = this.os(nom, cote)
      os.scale.setScalar(1 + plus * gros)
      os.updateMatrixWorld(true)
    }
  }

  /** Le bout de ce qui frappe, et sa direction. */
  private prendre(membre: Membre, cote: 'G' | 'D'): void {
    const { bout, racine, depasse } = MEMBRES[membre]
    BOUT.setFromMatrixPosition(this.os(bout, cote).matrixWorld)
    LONG.setFromMatrixPosition(this.os(racine, cote).matrixWorld).subVectors(BOUT, LONG).normalize()
    BOUT.addScaledVector(LONG, depasse)
  }
}

/** Quand ce côté-là touche, et avec quoi. `donne` : c'est lui qui donne le vrai coup. */
function lesTouches({ membre, touche, avant = [], deux }: Coup, donne: boolean): { a: number; membre: Membre }[] {
  const prepare = avant.filter(({ autre = false }) => autre !== donne).map((un) => ({ a: un.a, membre: un.membre ?? membre }))
  return donne || deux ? [...prepare, { a: touche, membre }] : prepare
}

const [BOUT, LONG] = [new THREE.Vector3(), new THREE.Vector3()]
