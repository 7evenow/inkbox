import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { hasard, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les fibres qui se tressent, et les points le long de chacune. */
const [BRINS, ANNEAUX] = [13, 30]
/** Il crève le sol en ce temps, fouette là-haut, puis y rentre. En secondes. */
const [SORT, RESTE, RENTRE] = [0.09, 0.3, 0.2]
/** Sa hauteur, le rayon de la tresse à sa base, et l'épaisseur d'une fibre, en mètres. */
const [HAUTEUR, TRESSE, GROS] = [4.4, 0.34, 0.11]

/** Un grand tentacule qui jaillit du sol, debout, le bout recourbé, et qui y rentre aussitôt. */
export class Surgissement {
  private readonly fibres: Fibres
  private readonly tirage = hasard(31)
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly ou = new THREE.Vector3()
  /** Vers où son bout se recourbe, et de combien sa tresse tourne. */
  private vers = 0
  private tordu = 0
  private age = Infinity

  constructor(loge: Loge) {
    this.fibres = new Fibres(loge, BRINS, ANNEAUX, (n) => n % 4 === 0)
  }

  jaillir(ou: THREE.Vector3): void {
    this.ou.copy(ou)
    this.vers = this.tirage() * Math.PI * 2
    this.tordu = 4 + this.tirage() * 3
    this.age = 0
  }

  avancer(dt: number): void {
    if (this.age === Infinity) return
    this.age += dt
    if (this.age >= SORT + RESTE + RENTRE) {
      this.age = Infinity
      return this.fibres.montrer(false)
    }
    // Il dépasse sa hauteur en sortant, puis s'y tasse, et rentre d'un trait.
    const sorti = palier(0, SORT, this.age) * (1 + 0.18 * Math.sin(Math.PI * palier(SORT * 0.6, SORT * 2.4, this.age))) * (1 - palier(SORT + RESTE, SORT + RESTE + RENTRE, this.age) ** 2)
    const fouet = Math.sin(this.age * 17) * 0.35
    const [cx, cz] = [Math.sin(this.vers), Math.cos(this.vers)]
    for (let brin = 0; brin < BRINS; brin++) {
      const angle = (brin / BRINS) * Math.PI * 2
      const loin = brin % 4 === 0 ? 0.4 : 1
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        const tourne = angle + s * this.tordu + this.age * 6
        const rayon = TRESSE * loin * (1 - 0.85 * s) + 0.02
        // Droit à la base, puis penché, et le bout qui revient en crochet.
        const penche = s ** 2 * (0.9 + fouet) - palier(0.75, 1, s) ** 2 * 0.3
        point.set(
          this.ou.x + cx * penche + Math.cos(tourne) * rayon,
          this.ou.y - 0.1 + HAUTEUR * sorti * (s - palier(0.8, 1, s) ** 2 * 0.09),
          this.ou.z + cz * penche + Math.sin(tourne) * rayon,
        )
      })
      this.fibres.poser(brin, this.points, (s) => GROS * (1 - 0.88 * s) * (0.85 + 0.15 * Math.sin(s * 12 - this.age * 20 + angle)))
    }
    this.fibres.montrer(true)
  }
}
