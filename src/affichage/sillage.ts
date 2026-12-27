import * as THREE from 'three'
import { palier } from '../commun/maths'
import type { Loge } from './loge'
import { Ruban } from './ruban'

/** L'encre reste dans l'air ce temps-là derrière un coup, en secondes. */
const DUREE = 0.16
/** Noir, clair et bordé d'encre, sans aucun noir, ou clair et bordé d'orange. */
export type Ton = 0 | 1 | 2 | 3
/** Places retenues, et tranches de pinceau entre deux places : la courbe reste ronde même quand le coup est très rapide. */
const [PLACES, ENTRE] = [24, 5]
/** Dessins par seconde, comme le reste de son encre. */
const CADENCE = 12

/** Le coup de pinceau que laisse un poing ou un pied qui frappe. */
export class Sillage {
  private readonly uniformes = { uImage: { value: 0 }, uClair: { value: 0 } }
  private readonly ruban: Ruban
  /** De la plus ancienne à la plus récente. */
  private places: { ou: THREE.Vector3; cote: THREE.Vector3; large: number; loin: number; age: number }[] = []
  private temps = 0

  constructor(loge: Loge, private readonly duree = DUREE) {
    this.ruban = new Ruban(loge, PLACES * ENTRE, this.uniformes, false)
  }

  effacer(): void {
    this.places = []
    this.ruban.montrer(0)
  }

  /**
   * `bout` : ce qui frappe, ou `null` quand le coup est fini. `long` : la direction du membre, en travers du trait. `large` : la largeur du trait, de 0 à 1.
   * `ton` : à 1, un trait de papier. Noir, celui d'un poing se perdrait sur l'autre, qui est noir aussi.
   */
  avancer(bout: THREE.Vector3 | null, long: THREE.Vector3, large: number, dt: number, ton: Ton = 0): void {
    this.temps += dt
    if (bout) this.uniformes.uClair.value = ton
    this.uniformes.uImage.value = Math.floor(this.temps * CADENCE)
    for (const place of this.places) place.age += dt
    this.places = this.places.filter(({ age }) => age < this.duree).slice(-PLACES + 1)
    const dernier = this.places[this.places.length - 1]
    if (bout && dt > 0) {
      const ecart = dernier ? dernier.ou.distanceTo(bout) : 0
      if (!dernier || ecart > 0.004) this.places.push({ ou: bout.clone(), cote: long.clone(), large, loin: (dernier?.loin ?? this.temps * 3) + ecart, age: 0 })
    }
    this.peindre()
  }

  private peindre(): void {
    const { places } = this
    if (places.length < 3) return this.ruban.montrer(0)
    let tranche = 0
    const total = (places.length - 1) * ENTRE
    // Celui d'une esquive s'effile en entier une fois le pas fini, au lieu de laisser un morceau derrière lui.
    const reste = this.uniformes.uClair.value === 2 ? 1 - palier(0, this.duree * 0.8, places[places.length - 1]!.age) : 1
    for (let n = 0; n < places.length - 1; n++) {
      const [a, b, c, d] = [places[Math.max(0, n - 1)]!, places[n]!, places[n + 1]!, places[Math.min(places.length - 1, n + 2)]!]
      for (let i = 0; i < ENTRE; i++) {
        const t = i / ENTRE
        const place = tranche / total
        courbe(MILIEU, a.ou, b.ou, c.ou, d.ou, t)
        COTE.lerpVectors(b.cote, c.cote, t)
        // En pointe au départ, plein vers le coup : le geste se lit d'un regard.
        const force = reste * b.large * palier(0, 0.75, place) * (1 - 0.35 * palier(0.9, 1, place))
        this.ruban.poser(tranche++, MILIEU, COTE, b.loin + (c.loin - b.loin) * t, force, 0.75 * (1 - place) ** 1.5)
      }
    }
    this.ruban.montrer(tranche)
  }
}

/** Passe en douceur par quatre points. */
function courbe(sortie: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number): void {
  const [t2, t3] = [t * t, t * t * t]
  sortie
    .set(0, 0, 0)
    .addScaledVector(a, (-t3 + 2 * t2 - t) / 2)
    .addScaledVector(b, (3 * t3 - 5 * t2 + 2) / 2)
    .addScaledVector(c, (-3 * t3 + 4 * t2 + t) / 2)
    .addScaledVector(d, (t3 - t2) / 2)
}

const [MILIEU, COTE] = [new THREE.Vector3(), new THREE.Vector3()]
