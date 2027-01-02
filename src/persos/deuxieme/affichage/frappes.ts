import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { palier } from '../../../commun/maths'
import type { Coup, Membre } from '../simulation/combat/coups'
import { Copies } from './copies'
import { MembreQuiFile } from './membre-qui-file'
import type { VueDuDeuxieme } from './vue'

/**
 * Pour chaque membre : ce qui grossit, de combien en plus de sa taille. Et quand il file : l'os d'où il part, qui disparaît avec tout ce qui le suit,
 * les deux os entre lesquels passe sa traînée, à quelle part du chemin, et sa demi-largeur, en mètres. Une tête, elle, reste toujours là.
 */
const MEMBRES: Readonly<Record<Membre, { grossit: readonly (readonly [os: string, plus: number])[]; file?: { part: string; de: string; a: string; ou: number; large: number } }>> = {
  main: { grossit: [['avantbras', 0.42], ['main', 0.75]], file: { part: 'avantbras', de: 'avantbras', a: 'main', ou: 1.15, large: 0.19 } },
  coude: { grossit: [['avantbras', 0.5]], file: { part: 'avantbras', de: 'bras', a: 'avantbras', ou: 1.05, large: 0.19 } },
  tete: { grossit: [['tete', 0.18]] },
  pied: { grossit: [['mollet', 0.2], ['pied', 0.46]], file: { part: 'mollet', de: 'mollet', a: 'pied', ou: 0.85, large: 0.34 } },
  genou: { grossit: [['mollet', 0.3]], file: { part: 'mollet', de: 'cuisse', a: 'mollet', ou: 1, large: 0.24 } },
}
/** Cet os-là n'a pas de côté. */
const AU_MILIEU = ['tete']
const COTES = ['G', 'D'] as const
/** Il grossit pendant cette part du geste, juste avant de toucher, puis reprend sa taille en celle-là. */
const [AVANT, APRES] = [0.12, 0.16]
/** Ses nouveaux coups sont plus brefs : le membre reprend sa taille en ce temps-là, en secondes. */
const DEGROSSIT = 0.13
/** Il file ce temps-là avant de toucher, et disparaît à la fin, pendant celui-ci : deux ou trois images. En secondes. */
const [FILE, DISPARAIT] = [0.07, 0.042]
/** Il ne reste presque rien d'un membre disparu : tout à fait à zéro, ses normales n'existeraient plus. */
const PRESQUE_RIEN = 0.02
/** Dans une scène, plus longue que ça, chacun de ses coups a autant de temps que s'il était seul : celui d'un geste de cette durée-ci. Au ralenti, un bras qui disparaît se verrait : il reste. En secondes. */
const [SCENE, SEUL] = [1.3, 0.55]

/** Ce que le joueur en règle, de 0 à 2. */
export interface Dosage {
  readonly file: number
  readonly copies: number
  readonly grossit: number
}

/** Ce qui frappe part trop vite pour l'oeil : il disparaît dans une traînée à ses couleurs, et réapparaît net à l'impact. */
export class Frappes {
  private readonly files: Readonly<Record<'G' | 'D', MembreQuiFile>>
  private readonly copies: Copies
  private readonly disparus: THREE.Object3D[] = []
  /** Les petites explosions qui lancent un membre à cette image. */
  readonly claques: NonNullable<Coup['claques']>[number][] = []
  /** Son geste à l'image d'avant, et où il en était. */
  private geste: Coup | null = null
  private place = 0

  constructor(
    loge: Loge,
    private readonly corps: Perso,
  ) {
    this.files = { G: new MembreQuiFile(loge), D: new MembreQuiFile(loge) }
    this.copies = new Copies(loge, corps)
  }

  effacer(): void {
    for (const cote of COTES) this.files[cote].oublier()
    this.copies.oublier()
  }

  /** Une fois sa pose choisie. */
  avancer({ coup }: VueDuDeuxieme, dt: number, { file, copies, grossit }: Dosage): void {
    for (const membre of Object.values(MEMBRES)) for (const [os] of membre.grossit) for (const cote of COTES) this.os(os, cote).scale.setScalar(1)
    for (const os of this.disparus.splice(0)) os.scale.setScalar(1)
    this.lancer(coup)
    const duree = coup ? (coup.geste.duree > SCENE ? SEUL : coup.geste.duree) : 1
    const part = coup ? duree / coup.geste.duree : 1
    let laisse: string | null = null
    const vont: (() => void)[] = []
    for (const cote of COTES) {
      const touches = coup ? lesTouches(coup.geste, cote === (coup.aGauche ? 'G' : 'D')) : []
      for (const { membre, a } of touches) this.grossir(membre, cote, a, coup!, part, grossit)
      const avant = (temps: number): number => (temps / duree) * part
      const trace = file > 0 ? touches.find(({ membre, a }) => MEMBRES[membre].file && coup!.place > a - avant(FILE) && coup!.place <= a + 1e-4) : undefined
      const sien = trace && MEMBRES[trace.membre].file!
      if (sien) this.prendre(sien, cote)
      this.files[cote].avancer(sien ? BOUT : null, sien ? sien.large * file : 0, dt)
      if (!sien || coup!.geste.duree > SCENE || coup!.place >= trace.a - 1e-4 || coup!.place < trace.a - avant(DISPARAIT)) continue
      const os = this.corps.os(sien.part + cote)
      if (coup!.geste.grand) laisse = sien.part + cote
      vont.push(() => this.disparaitre(os))
    }
    // Ses copies se prennent sur le membre encore entier.
    this.copies.avancer(laisse, copies, dt)
    for (const va of vont) va()
  }

  private os(nom: string, cote: 'G' | 'D'): THREE.Object3D {
    return this.corps.os(AU_MILIEU.includes(nom) ? nom : nom + cote)
  }

  private disparaitre(os: THREE.Object3D): void {
    os.scale.setScalar(PRESQUE_RIEN)
    os.updateMatrixWorld(true)
    this.disparus.push(os)
  }

  private lancer(coup: VueDuDeuxieme['coup']): void {
    this.claques.length = 0
    const neuf = coup !== null && (coup.geste !== this.geste || coup.place < this.place)
    const avant = neuf ? -1 : this.place
    for (const claque of coup?.geste.claques ?? []) if (claque.a > avant && claque.a <= coup!.place) this.claques.push(claque)
    this.geste = coup?.geste ?? null
    this.place = coup?.place ?? 0
  }

  /** `part` : ce que vaut ici une part de geste. */
  private grossir(membre: Membre, cote: 'G' | 'D', touche: number, { geste, place }: NonNullable<VueDuDeuxieme['coup']>, part: number, dose: number): void {
    const apres = geste.boxe ? DEGROSSIT / geste.duree : APRES * part
    const gros = palier(touche - AVANT * part, touche, place) ** 3 * (1 - palier(touche, touche + apres, place)) * dose
    if (gros <= 0) return
    for (const [nom, plus] of MEMBRES[membre].grossit) {
      const os = this.os(nom, cote)
      os.scale.setScalar(1 + plus * gros)
      os.updateMatrixWorld(true)
    }
  }

  /** Où passe sa traînée. */
  private prendre({ de, a, ou }: { de: string; a: string; ou: number }, cote: 'G' | 'D'): void {
    DE.setFromMatrixPosition(this.corps.os(de + cote).matrixWorld)
    BOUT.setFromMatrixPosition(this.corps.os(a + cote).matrixWorld).sub(DE).multiplyScalar(ou).add(DE)
  }
}

/** Quand ce côté-là touche, et avec quoi. `donne` : c'est lui qui donne le vrai coup. */
function lesTouches({ membre, touche, avant = [], deux }: Coup, donne: boolean): { a: number; membre: Membre }[] {
  const prepare = avant.filter(({ autre = false }) => autre !== donne).map((un) => ({ a: un.a, membre: un.membre ?? membre }))
  return donne || deux ? [...prepare, { a: touche, membre }] : prepare
}

const [BOUT, DE] = [new THREE.Vector3(), new THREE.Vector3()]
