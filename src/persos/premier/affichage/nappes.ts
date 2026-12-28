import * as THREE from 'three'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Loge } from '../../../affichage/loge'
import { angleCourt, hasard, palier } from '../../../commun/maths'
import ENCRE_DE_FLAQUE from './nuanceurs/flaque-encre.frag.glsl?raw'
import TRAIT from './nuanceurs/flaque.glsl?raw'
import SOMMETS from './nuanceurs/flaque.vert.glsl?raw'
import LIQUIDE from './nuanceurs/liquide.glsl?raw'
import COULEURS from './nuanceurs/nappe.frag.glsl?raw'

/** Flaques et traînées visibles en même temps. */
const [FLAQUES, TRAINEES] = [8, 2]
/** Les points d'un contour, les anneaux du milieu au bord ; ceux d'une traînée, en long et en travers. */
const [TOUR, ANNEAUX, LONG, TRAVERS] = [120, 5, 48, 7]
/** Une flaque s'étale en ce temps, et se retire en celui-ci, en secondes. */
const [ETALE, RETIRE] = [0.28, 1.4]

interface Nappe {
  readonly forme: THREE.BufferGeometry
  readonly positions: Float32Array
  readonly uniformes: ReturnType<typeof uniformes>
  age: number
  duree: number
  /** D'une flaque : son rayon dans chaque direction, en parts de sa taille. */
  readonly contour: number[]
  rayon: number
  readonly milieu: THREE.Vector3
  /** D'une traînée : ce qu'elle suit, pendant combien de temps, et par où il est passé. */
  source: (() => THREE.Vector3) | null
  suit: number
  readonly chemin: THREE.Vector3[]
}

const uniformes = () => ({ uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() } })

/**
 * Son encre liquide au sol : au bord de coup de pinceau comme sa flaque de combat, mais épaisse et luisante. Des flaques au contour
 * d'éclaboussure (`etaler`) et des traînées derrière ce qui glisse (`glisser`). Elles s'étalent, puis se retirent.
 */
export class Nappes {
  private readonly flaques: Nappe[]
  private readonly trainees: Nappe[]
  private readonly tirage = hasard(29)
  private prochaine = 0
  private trainee = 0

  constructor(loge: Loge) {
    const tour: number[] = []
    for (let n = 0; n < TOUR; n++) {
      const suivant = (n + 1) % TOUR
      tour.push(TOUR * ANNEAUX, n, suivant)
      for (let a = 0; a < ANNEAUX - 1; a++) {
        const [i, j] = [a * TOUR + n, a * TOUR + suivant]
        tour.push(i, i + TOUR, j, j, i + TOUR, j + TOUR)
      }
    }
    const ruban: number[] = []
    for (let a = 0; a < LONG - 1; a++) {
      for (let c = 0; c < TRAVERS - 1; c++) {
        const i = a * TRAVERS + c
        ruban.push(i, i + TRAVERS, i + 1, i + 1, i + TRAVERS, i + TRAVERS + 1)
      }
    }
    const bordsDeFlaque = new Float32Array(TOUR * ANNEAUX + 1).map((_, i) => (i === TOUR * ANNEAUX ? 0 : (Math.floor(i / TOUR) + 1) / ANNEAUX))
    const bordsDeRuban = new Float32Array(LONG * TRAVERS).map((_, i) => Math.abs((i % TRAVERS) / (TRAVERS - 1) - 0.5) * 2)
    this.flaques = Array.from({ length: FLAQUES }, () => creer(loge, bordsDeFlaque, tour))
    this.trainees = Array.from({ length: TRAINEES }, () => creer(loge, bordsDeRuban, ruban))
  }

  effacer(): void {
    for (const nappe of [...this.flaques, ...this.trainees]) {
      nappe.duree = 0
      nappe.forme.setDrawRange(0, 0)
    }
  }

  /** Une flaque de `rayon` mètres éclabousse le sol à cet endroit, et se retire au bout de `duree` secondes. */
  etaler(ou: THREE.Vector3, rayon: number, duree = 8): void {
    const nappe = this.flaques[this.prochaine]!
    this.prochaine = (this.prochaine + 1) % FLAQUES
    Object.assign(nappe, { age: 0, duree, rayon })
    nappe.milieu.copy(ou).setY(ou.y + 0.012 + 0.0016 * this.prochaine)
    const bosses = [3, 5, 9].map((n) => ({ n, phase: this.tirage() * 6.3, force: 0.5 / n }))
    const jets = Array.from({ length: 6 }, () => ({ vers: this.tirage() * 6.3, long: 0.2 + 0.45 * this.tirage(), large: 0.05 + 0.08 * this.tirage() }))
    for (let i = 0; i < TOUR; i++) {
      const angle = (i / TOUR) * Math.PI * 2
      let r = 0.86
      for (const { n, phase, force } of bosses) r += force * Math.sin(n * angle + phase)
      // Des langues qui partent du bord, comme d'un seau qu'on jette.
      for (const { vers, long, large } of jets) r += long * Math.exp(-((angleCourt(angle - vers) / large) ** 2))
      nappe.contour[i] = r
    }
  }

  /** Une traînée suit `source` au sol pendant `suit` secondes, large de `large` mètres. */
  glisser(source: () => THREE.Vector3, suit: number, large: number, sol: number): void {
    const nappe = this.trainees[this.trainee]!
    this.trainee = (this.trainee + 1) % TRAINEES
    Object.assign(nappe, { age: 0, duree: suit + 2, rayon: large, source, suit })
    nappe.chemin.length = 0
    nappe.milieu.copy(source()).setY(sol + 0.03 + 0.002 * this.trainee)
  }

  avancer(dt: number): void {
    for (const nappe of this.flaques) if (this.vivre(nappe, dt)) this.arrondir(nappe)
    for (const nappe of this.trainees) if (this.vivre(nappe, dt)) this.tirer(nappe)
  }

  private vivre(nappe: Nappe, dt: number): boolean {
    if (nappe.duree === 0) return false
    nappe.age += dt
    if (nappe.age >= nappe.duree + RETIRE) {
      nappe.duree = 0
      nappe.forme.setDrawRange(0, 0)
      return false
    }
    nappe.uniformes.uTemps.value = nappe.age
    nappe.uniformes.uImage.value = Math.floor(nappe.age * 12)
    nappe.uniformes.uMilieu.value.copy(nappe.milieu)
    return true
  }

  private arrondir({ forme, positions, age, duree, rayon, milieu, contour }: Nappe): void {
    // Elle claque d'un coup, puis finit de s'étendre ; à la fin elle se referme sur elle-même.
    const etale = 1 - (1 - palier(0, ETALE, age)) ** 3 + 0.08 * palier(ETALE, 2, age)
    const reste = 1 - palier(duree, duree + RETIRE, age)
    for (let i = 0; i < TOUR; i++) {
      const angle = (i / TOUR) * Math.PI * 2
      // En se retirant, les langues rentrent les premières.
      const loin = rayon * etale * reste * (0.86 + (contour[i]! - 0.86) * reste)
      for (let a = 0; a < ANNEAUX; a++) {
        const r = (loin * (a + 1)) / ANNEAUX
        positions.set([milieu.x + Math.sin(angle) * r, milieu.y, milieu.z + Math.cos(angle) * r], (a * TOUR + i) * 3)
      }
    }
    positions.set([milieu.x, milieu.y, milieu.z], TOUR * ANNEAUX * 3)
    forme.getAttribute('position').needsUpdate = true
    forme.setDrawRange(0, Infinity)
  }

  private tirer({ forme, positions, age, duree, rayon, milieu, source, suit, chemin }: Nappe): void {
    if (age <= suit) {
      const ici = source!()
      if (chemin.length === 0 || Math.hypot(ici.x - chemin[chemin.length - 1]!.x, ici.z - chemin[chemin.length - 1]!.z) > 0.05) chemin.push(ici.clone())
    }
    if (chemin.length < 2) return forme.setDrawRange(0, 0)
    const reste = 1 - palier(duree, duree + RETIRE, age)
    for (let a = 0; a < LONG; a++) {
      const s = a / (LONG - 1)
      // En se retirant, elle se raccourcit par sa queue.
      const rang = (1 - reste + s * reste) * (chemin.length - 1)
      const i = Math.min(chemin.length - 2, Math.floor(rang))
      const [avant, apres] = [chemin[i]!, chemin[i + 1]!]
      const [x, z] = [avant.x + (apres.x - avant.x) * (rang - i), avant.z + (apres.z - avant.z) * (rang - i)]
      const long = Math.hypot(apres.x - avant.x, apres.z - avant.z) || 1
      const [tx, tz] = [(apres.z - avant.z) / long, -(apres.x - avant.x) / long]
      // Fine au départ, pleine là où il s'arrête, et irrégulière entre les deux.
      const large = (rayon / 2) * Math.sqrt(reste) * (0.2 + 0.8 * palier(0, 0.8, s)) * (1 + 0.28 * Math.sin(s * 37) * Math.sin(s * 13 + 1)) * (1 - 0.6 * palier(0.93, 1, s))
      for (let c = 0; c < TRAVERS; c++) {
        const v = (c / (TRAVERS - 1) - 0.5) * 2 * large
        positions.set([x + tx * v, milieu.y, z + tz * v], (a * TRAVERS + c) * 3)
      }
    }
    forme.getAttribute('position').needsUpdate = true
    forme.setDrawRange(0, Infinity)
  }
}

function creer(loge: Loge, bords: Float32Array, triangles: number[]): Nappe {
  const forme = new THREE.BufferGeometry()
  const positions = new Float32Array(bords.length * 3)
  const siens = uniformes()
  forme.setAttribute('position', attributVif(positions, 3))
  forme.setAttribute('bord', new THREE.BufferAttribute(bords, 1))
  forme.setIndex(triangles)
  forme.setDrawRange(0, 0)
  const options = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }
  loge.ajouter({ aplats: materiau(SOMMETS, [LIQUIDE, TRAIT, COULEURS], siens, options), encre: materiau(SOMMETS, [ENCRE, LIQUIDE, TRAIT, ENCRE_DE_FLAQUE], siens, options) })(forme)
  return { forme, positions, uniformes: siens, age: 0, duree: 0, contour: Array<number>(TOUR).fill(1), rayon: 0, milieu: new THREE.Vector3(), source: null, suit: 0, chemin: [] }
}
