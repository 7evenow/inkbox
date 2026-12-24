import * as THREE from 'three'
import { materiau } from './materiau'
import ENCRE from './nuanceurs/encre.glsl?raw'
import PINCEAU from './nuanceurs/pinceau.glsl?raw'
import RAIL from './nuanceurs/rail.glsl?raw'
import ENCRE_DU_RAIL from './nuanceurs/vague-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/vague.frag.glsl?raw'
import SOMMETS from './nuanceurs/vague.vert.glsl?raw'
import type { Rendu } from './rendu'

/** Points en travers du trait, puis du haut en bas de ses coulures. */
const [TRAVERS, COULURE] = [9, 3]
const PAR_TRANCHE = TRAVERS + COULURE
/** La moitié de sa largeur, de combien ses bords retombent, et la longueur des coulures, en mètres. */
const [LARGE, RETOMBE, COULE] = [0.17, 0.05, 0.42]

/** Un trait de pinceau qui suit un chemin dans l'air. `coule` : l'encre en goutte dessous. */
export class Ruban {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly traits: Float32Array

  constructor(rendu: Rendu, tranches: number, uniformes: { uImage: { value: number } }, private readonly coule = true) {
    const sommets = tranches * PAR_TRANCHE
    this.positions = new Float32Array(sommets * 3)
    this.traits = new Float32Array(sommets * 3)
    const triangles: number[] = []
    for (let a = 0; a < tranches - 1; a++) {
      for (let u = 0; u < PAR_TRANCHE - 1; u++) {
        if (u === TRAVERS - 1) continue
        const i = a * PAR_TRANCHE + u
        triangles.push(i, i + 1, i + PAR_TRANCHE, i + 1, i + PAR_TRANCHE + 1, i + PAR_TRANCHE)
      }
    }
    const voile = new Float32Array(sommets).map((_, i) => (i % PAR_TRANCHE < TRAVERS ? 0 : 1))
    this.forme.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('trait', new THREE.BufferAttribute(this.traits, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('voile', new THREE.BufferAttribute(voile, 1))
    this.forme.setIndex(triangles)
    this.montrer(0)
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({
      aplats: materiau(SOMMETS, [PINCEAU, RAIL, COULEURS], uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, PINCEAU, RAIL, ENCRE_DU_RAIL], uniformes, options),
    })(this.forme)
  }

  /** `cote` : en travers du trait. `loin` : le chemin parcouru jusque-là. `force` : sa largeur, de 0 à 1. `sec` : ce qui en a disparu. */
  poser(tranche: number, milieu: THREE.Vector3, cote: THREE.Vector3, loin: number, force: number, sec: number): void {
    const { positions, traits } = this
    let k = tranche * PAR_TRANCHE * 3
    for (let i = 0; i < PAR_TRANCHE; i++) {
      const enTravers = i < TRAVERS
      const u = enTravers ? (i / (TRAVERS - 1)) * 2 - 1 : (i - TRAVERS) / (COULURE - 1)
      const ecart = enTravers ? u * LARGE * force : 0
      positions[k] = milieu.x + cote.x * ecart
      positions[k + 1] = milieu.y + cote.y * ecart - (enTravers ? RETOMBE * u * u : 0.01 + (this.coule ? COULE : 0) * u) * force
      positions[k + 2] = milieu.z + cote.z * ecart
      traits[k] = loin
      traits[k + 1] = u
      traits[k + 2] = sec
      k += 3
    }
  }

  montrer(tranches: number): void {
    this.forme.setDrawRange(0, Math.max(0, tranches - 1) * (PAR_TRANCHE - 2) * 6)
    if (tranches < 2) return
    this.forme.attributes.position!.needsUpdate = true
    this.forme.attributes.trait!.needsUpdate = true
  }
}
