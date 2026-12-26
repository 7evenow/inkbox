import * as THREE from 'three'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import PINCEAU from '../../../affichage/nuanceurs/pinceau.glsl?raw'
import ENCRE_DE_LA_VAGUE from '../../../affichage/nuanceurs/vague-encre.frag.glsl?raw'
import COULEURS from '../../../affichage/nuanceurs/vague.frag.glsl?raw'
import SOMMETS from '../../../affichage/nuanceurs/vague.vert.glsl?raw'
import type { Rendu } from '../../../affichage/rendu'
import { palier } from '../../../commun/maths'
import type { Chemin } from './chemin'
import VAGUE from './nuanceurs/vague.glsl?raw'
import type { Rebond } from './rebond'

/** Ses voiles : de quel côté chacun se lève, son écart, sa largeur et sa hauteur, en mètres. Les deux derniers restent à plat. */
const VOILES = [
  { cote: 1, ecart: 0.1, large: 1.5, haut: 1.4, phase: 0 },
  { cote: -1, ecart: 0.1, large: 1.5, haut: 1.4, phase: 2.2 },
  { cote: 1, ecart: 0, large: 0.6, haut: 0.02, phase: 0 },
  { cote: -1, ecart: 0, large: 0.6, haut: 0.02, phase: 0 },
] as const
/** Points le long du chemin, et du pied à la crête. */
const [LONG, TRAVERS] = [44, 13]
const PAR_VOILE = LONG * TRAVERS
/** Elle montre ce temps-là de son chemin, en secondes. */
const DUREE = 0.36
/** Dessins par seconde. */
const CADENCE = 12

/**
 * Peint une forme comme une gerbe d'encre. Elle a besoin de `position`, de `trait` (mètres le long du coup de pinceau,
 * du pied à la crête, âge de 0 à 1) et de `voile`, son numéro. `uForce` : ce qu'il en reste.
 */
export function peindreEnGerbe(rendu: Rendu, forme: THREE.BufferGeometry, uniformes: { uImage: { value: number }; uForce: { value: number } }): void {
  const options = { side: THREE.DoubleSide }
  rendu.ajouter({
    aplats: materiau(SOMMETS, [PINCEAU, VAGUE, COULEURS], uniformes, options),
    encre: materiau(SOMMETS, [ENCRE, PINCEAU, VAGUE, ENCRE_DE_LA_VAGUE], uniformes, options),
  })(forme)
}

/** Les gerbes d'encre qui se lèvent derrière lui, peintes au pinceau. */
export class Vague {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(VOILES.length * PAR_VOILE * 3)
  private readonly traits = new Float32Array(VOILES.length * PAR_VOILE * 3)
  private readonly uniformes = { uImage: { value: 0 }, uForce: { value: 0 } }

  constructor(rendu: Rendu) {
    const voile = new Float32Array(VOILES.length * PAR_VOILE).map((_, i) => Math.floor(i / PAR_VOILE))
    const triangles: number[] = []
    for (let n = 0; n < VOILES.length; n++) {
      for (let a = 0; a < LONG - 1; a++) {
        for (let u = 0; u < TRAVERS - 1; u++) {
          const i = n * PAR_VOILE + a * TRAVERS + u
          triangles.push(i, i + 1, i + TRAVERS, i + 1, i + TRAVERS + 1, i + TRAVERS)
        }
      }
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('trait', attributVif(this.traits, 3))
    this.forme.setAttribute('voile', new THREE.BufferAttribute(voile, 1))
    this.forme.setIndex(triangles)
    this.effacer()
    peindreEnGerbe(rendu, this.forme, this.uniformes)
  }

  effacer(): void {
    this.forme.setDrawRange(0, 0)
  }

  avancer(force: number, chemin: Chemin, rebond: Rebond): void {
    if (force < 0.02) return this.effacer()
    this.uniformes.uImage.value = Math.floor(chemin.temps * CADENCE)
    this.uniformes.uForce.value = force
    for (let a = 0; a < LONG; a++) this.dresser(a, chemin, rebond)
    this.forme.setDrawRange(0, Infinity)
    this.forme.attributes.position!.needsUpdate = true
    this.forme.attributes.trait!.needsUpdate = true
  }

  /** Une tranche de la vague, à cet âge. */
  private dresser(a: number, chemin: Chemin, rebond: Rebond): void {
    const age = a / (LONG - 1)
    const fait = chemin.retrouver(age * DUREE)
    const { ici, haut: dessus, cote: gauche } = chemin
    const { haut: monte, ecrase } = rebond.retrouver(age * DUREE, chemin.longueur - fait)
    const allure = palier(4, 18, chemin.longueur - fait + 14 * (1 - age))
    // Elle se lève vite, puis retombe. Là où la masse a touché, elle gicle plus haut et plus large.
    const leve = palier(0.02, 0.5, age) * (1 - 0.55 * palier(0.55, 1, age))
    const gicle = 0.8 + 0.6 * Math.max(0, ecrase)
    VOILES.forEach(({ cote, ecart, large, haut, phase }, n) => {
      const debout = haut > 0.1
      const houle = 1 + 0.3 * Math.sin(fait * 1.25 + phase) + 0.12 * Math.sin(fait * 3.1 + phase)
      const socle = debout ? monte * (1 - 0.6 * age) : 0
      let k = (n * PAR_VOILE + a * TRAVERS) * 3
      for (let i = 0; i < TRAVERS; i++) {
        const u = i / (TRAVERS - 1)
        const loin = cote * (ecart + (debout ? age * 0.55 : 0) + large * gicle * (0.15 + 0.85 * age ** 0.7) * (0.25 * u + 0.75 * u * u) * houle)
        const hauteur = 0.02 + socle + haut * gicle * leve * houle * allure * Math.sin(u * Math.PI * 0.68)
        POINT.copy(ici).addScaledVector(gauche, loin).addScaledVector(dessus, hauteur).toArray(this.positions, k)
        this.traits[k] = fait
        this.traits[k + 1] = u
        this.traits[k + 2] = age
        k += 3
      }
    })
  }
}

const POINT = new THREE.Vector3()
