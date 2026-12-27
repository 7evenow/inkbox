import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { materiau, type Uniformes } from '../../../affichage/materiau'

/** Pour ce qui n'a pas de contour. */
export const SANS_TRAIT = 'out vec4 couleur; void main() { couleur = vec4(0.); discard; }'

/** Ses nuanceurs : le mouvement de chacune, ses couleurs, et les données de son trait. */
interface Nuanceurs {
  readonly sommets: readonly string[]
  readonly aplats: readonly string[]
  readonly encre: readonly string[]
}

/** `retard` : elle attend ce temps-là pour naître, en secondes. `elan` : elle l'accompagne à cette vitesse, en m/s. */
export interface Suite {
  readonly retard?: number
  readonly elan?: THREE.Vector3
}

/**
 * Des formes toutes pareilles, qui jaillissent par dizaines. Chacune naît, vit et meurt sur la carte graphique : le jeu n'écrit que sa naissance.
 * `champs` : ce qu'il en écrit, et combien de nombres pour chaque. Le nuanceur les lit sous le même nom.
 */
export class Volee {
  private readonly uTemps = { value: 0 }
  private readonly attributs: THREE.InstancedBufferAttribute[]
  private readonly forme = new THREE.InstancedBufferGeometry()
  private suivante = 0
  /** Quand meurt la dernière. */
  private fin = 0

  /** `places` : autant vivent à la fois. Au-delà, les plus anciennes laissent la leur. `desAplats` : des options pour ses couleurs seules, pas pour son trait, et leur ordre de dessin. */
  constructor(
    loge: Loge,
    modele: THREE.BufferGeometry,
    champs: Readonly<Record<string, number>>,
    private readonly places: number,
    { sommets, aplats, encre }: Nuanceurs,
    siens: Uniformes = {},
    options: THREE.ShaderMaterialParameters = {},
    { ordre = 0, ...desAplats }: THREE.ShaderMaterialParameters & { ordre?: number } = {},
  ) {
    const { forme } = this
    for (const [nom, attribut] of Object.entries(modele.attributes)) forme.setAttribute(nom, attribut)
    forme.setIndex(modele.index)
    this.attributs = Object.entries(champs).map(([nom, taille]) => {
      const attribut = new THREE.InstancedBufferAttribute(new Float32Array(places * taille), taille).setUsage(THREE.DynamicDrawUsage)
      forme.setAttribute(nom, attribut)
      return attribut
    })
    this.vider()
    const [uniformes, faces] = [{ uTemps: this.uTemps, ...siens }, { side: THREE.DoubleSide, ...options }]
    loge.ajouter({ aplats: materiau(sommets, aplats, uniformes, { ...faces, ...desAplats }), encre: materiau(sommets, encre, uniformes, faces), ordre })(forme)
  }

  get temps(): number {
    return this.uTemps.value
  }

  vider(): void {
    this.forme.instanceCount = 0
    this.suivante = this.fin = this.uTemps.value = 0
  }

  avancer(dt: number): void {
    this.uTemps.value += dt
    // Plus rien ne vit : plus rien à dessiner, et leur temps repart de zéro.
    if (this.uTemps.value > this.fin) this.vider()
  }

  /** `fin` : l'instant où elle disparaît. Puis ses valeurs, champ par champ. */
  naitre(fin: number, ...valeurs: readonly (readonly number[])[]): void {
    const place = this.suivante
    this.suivante = (place + 1) % this.places
    this.forme.instanceCount = Math.max(this.forme.instanceCount, place + 1)
    this.fin = Math.max(this.fin, fin)
    this.attributs.forEach((attribut, i) => {
      attribut.set(valeurs[i]!, place * attribut.itemSize)
      attribut.addUpdateRange(place * attribut.itemSize, attribut.itemSize)
      attribut.needsUpdate = true
    })
  }
}
