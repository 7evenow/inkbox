import * as THREE from 'three'
import { attributVif } from '../../../affichage/materiau'
import type { Rendu } from '../../../affichage/rendu'
import { hasard, palier } from '../../../commun/maths'
import { peindreEnGerbe } from './vague'

/** Des coups de pinceau en arc, tout autour du choc, et leurs points : le long de l'arc, et du pied à la crête. */
const [COUPS, LONG, TRAVERS] = [7, 26, 11]
const PAR_COUP = LONG * TRAVERS
/** La gerbe : sa durée, en secondes, son rayon et sa hauteur, en mètres. */
const [DUREE, RAYON, HAUT] = [0.62, 0.95, 1.05]
/** Dessins par seconde, comme la vague de sa course. */
const CADENCE = 12

/** Une gerbe d'encre qui jaillit en rond autour d'un choc, peinte comme les gerbes de sa course. */
export class Eclat {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(COUPS * PAR_COUP * 3)
  private readonly traits = new Float32Array(COUPS * PAR_COUP * 3)
  private readonly uniformes = { uImage: { value: 0 }, uForce: { value: 1 } }
  private readonly coups: { angle: number; ouvert: number; haut: number; penche: number; retard: number }[]
  private age = Infinity
  private taille = 1
  private aplati = 1
  private duree = DUREE
  /** La direction dans laquelle elle jaillit, et les deux autres : elle s'ouvre autour. */
  private readonly haut = new THREE.Vector3(0, 1, 0)
  private readonly cote = new THREE.Vector3(1, 0, 0)
  private readonly avant = new THREE.Vector3(0, 0, 1)

  constructor(rendu: Rendu) {
    const tirage = hasard(41)
    const entre = (min: number, max: number) => min + (max - min) * tirage()
    this.coups = Array.from({ length: COUPS }, (_, n) => ({
      angle: ((n + entre(-0.25, 0.25)) / COUPS) * Math.PI * 2,
      ouvert: entre(0.55, 0.95),
      haut: entre(0.55, 1.15),
      penche: entre(0.5, 1.1),
      retard: entre(0, 0.12),
    }))
    const triangles: number[] = []
    for (let n = 0; n < COUPS; n++) {
      for (let a = 0; a < LONG - 1; a++) {
        for (let u = 0; u < TRAVERS - 1; u++) {
          const i = n * PAR_COUP + a * TRAVERS + u
          triangles.push(i, i + 1, i + TRAVERS, i + 1, i + TRAVERS + 1, i + TRAVERS)
        }
      }
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('trait', attributVif(this.traits, 3))
    this.forme.setAttribute('voile', new THREE.BufferAttribute(new Float32Array(COUPS * PAR_COUP).map((_, i) => Math.floor(i / PAR_COUP)), 1))
    this.forme.setIndex(triangles)
    this.effacer()
    peindreEnGerbe(rendu, this.forme, this.uniformes)
  }

  /** `sens` : la direction du choc. Vers le haut, si rien n'est précisé. `aplati` : la part de sa hauteur qu'elle garde. */
  jaillir(sens: Readonly<THREE.Vector3> = HAUT_DE_LA_VILLE, taille = 1, duree = DUREE, aplati = 1): void {
    this.age = 0
    this.duree = duree
    this.taille = taille
    this.aplati = aplati
    this.haut.copy(sens).normalize()
    this.cote.set(this.haut.z, 0, -this.haut.x)
    if (this.cote.lengthSq() < 1e-4) this.cote.set(1, 0, 0)
    this.cote.normalize()
    this.avant.crossVectors(this.cote, this.haut)
  }

  effacer(): void {
    this.age = Infinity
    this.forme.setDrawRange(0, 0)
  }

  /** `x`, `y`, `z` : le milieu du choc. */
  avancer(x: number, y: number, z: number, dt: number): void {
    if (this.age > this.duree) return this.effacer()
    this.age += dt
    this.uniformes.uImage.value = Math.floor(this.age * CADENCE)
    const { cote, avant, haut: monte, taille, aplati } = this
    let k = 0
    this.coups.forEach(({ angle, ouvert, haut, penche, retard }, n) => {
      const part = Math.max(0, this.age / this.duree - retard) / (1 - retard)
      // Elle jaillit d'un coup, s'ouvre, puis retombe en séchant.
      const leve = HAUT * haut * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * part ** 0.6))
      const ouvre = RAYON * (0.3 + 0.7 * palier(0, 0.5, part))
      for (let a = 0; a < LONG; a++) {
        const s = a / (LONG - 1)
        const ici = angle + (s - 0.5) * 2 * ouvert
        // Chaque coup de pinceau commence et finit en pointe.
        const plein = Math.sin(Math.PI * (0.04 + 0.92 * s)) ** 0.8
        for (let i = 0; i < TRAVERS; i++) {
          const u = i / (TRAVERS - 1)
          const loin = ouvre * (0.45 + 0.75 * u * u * penche * plein)
          const [a1, a2, a3] = [Math.sin(ici) * loin * taille, Math.cos(ici) * loin * taille, (0.02 + leve * plein * Math.sin(u * Math.PI * 0.62)) * taille * aplati]
          this.positions[k] = x + cote.x * a1 + avant.x * a2 + monte.x * a3
          this.positions[k + 1] = y + cote.y * a1 + avant.y * a2 + monte.y * a3
          this.positions[k + 2] = z + cote.z * a1 + avant.z * a2 + monte.z * a3
          this.traits[k] = n * 5.3 + s * ouvert * 2.2
          this.traits[k + 1] = u
          this.traits[k + 2] = 0.1 + 0.85 * part
          k += 3
        }
      }
    })
    this.forme.setDrawRange(0, Infinity)
    this.forme.attributes.position!.needsUpdate = true
    this.forme.attributes.trait!.needsUpdate = true
  }
}

const HAUT_DE_LA_VILLE = new THREE.Vector3(0, 1, 0)
