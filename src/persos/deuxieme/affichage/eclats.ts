import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import HASARD from '../../../affichage/nuanceurs/hasard.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_D_ECLAT from './nuanceurs/eclat-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/eclat.frag.glsl?raw'
import ECLAT from './nuanceurs/eclat.glsl?raw'
import SOMMETS from './nuanceurs/eclat.vert.glsl?raw'

/** Autant vivent à la fois. Au-delà, les plus anciens laissent leur place. */
const PLACES = 220
/** Pour chacun : d'où il part, vers où, de combien il l'accompagne, sa vie, et son genre. */
const CHAMPS = { depart: 3, lancee: 3, elan: 3, vie: 4, genre: 1 } as const

export type GenreDEclat = 'éclat' | 'cercle' | 'étincelle' | 'rayon'
const GENRES: readonly GenreDEclat[] = ['éclat', 'cercle', 'étincelle', 'rayon']
const NUL = new THREE.Vector3()

/** Ce qui claque quand ça explose. Chacun naît, vit et meurt sur la carte graphique : le jeu n'écrit que sa naissance. */
export class Eclats {
  private readonly uTemps = { value: 0 }
  private readonly forme = new THREE.InstancedBufferGeometry()
  private readonly attributs: THREE.InstancedBufferAttribute[]
  private readonly tirage = hasard(61)
  private suivant = 0
  /** Quand meurt le dernier. */
  private fin = 0

  constructor(loge: Loge) {
    const { forme } = this
    forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    forme.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    forme.setIndex([0, 1, 2, 0, 2, 3])
    this.attributs = Object.entries(CHAMPS).map(([nom, taille]) => {
      const attribut = new THREE.InstancedBufferAttribute(new Float32Array(PLACES * taille), taille).setUsage(THREE.DynamicDrawUsage)
      forme.setAttribute(nom, attribut)
      return attribut
    })
    this.vider()
    const [uniformes, options] = [{ uTemps: this.uTemps }, { side: THREE.DoubleSide }]
    loge.ajouter({
      aplats: materiau(SOMMETS, [HASARD, ECLAT, COULEURS], uniformes, options),
      encre: materiau(SOMMETS, [HASARD, ECLAT, ENCRE, ENCRE_D_ECLAT], uniformes, options),
    })(forme)
  }

  vider(): void {
    this.forme.instanceCount = 0
    this.suivant = this.fin = this.uTemps.value = 0
  }

  avancer(dt: number): void {
    this.uTemps.value += dt
    // Plus rien ne vit : plus rien à dessiner, et leur temps repart de zéro.
    if (this.uTemps.value > this.fin) this.vider()
  }

  /**
   * `sens` : d'un éclat et du cercle, la direction du souffle, de longueur 1 ; d'un rayon, jusqu'où il va ; d'une étincelle, sa vitesse.
   * `retard` : il attend ce temps-là pour claquer. `elan` : il l'accompagne à cette vitesse.
   */
  naitre(genre: GenreDEclat, ou: THREE.Vector3, sens: THREE.Vector3, duree: number, taille: number, { retard = 0, elan = NUL }: { retard?: number; elan?: THREE.Vector3 } = {}): void {
    const place = this.suivant
    this.suivant = (place + 1) % PLACES
    this.forme.instanceCount = Math.max(this.forme.instanceCount, place + 1)
    const debut = this.uTemps.value + retard
    this.fin = Math.max(this.fin, debut + duree)
    const valeurs = [ou.toArray(), sens.toArray(), elan.toArray(), [debut, duree, taille, this.tirage()], [GENRES.indexOf(genre)]]
    this.attributs.forEach((attribut, i) => {
      attribut.set(valeurs[i]!, place * attribut.itemSize)
      attribut.addUpdateRange(place * attribut.itemSize, attribut.itemSize)
      attribut.needsUpdate = true
    })
  }
}
