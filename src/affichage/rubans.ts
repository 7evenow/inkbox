import * as THREE from 'three'
import { hasard, palier } from '../commun/maths'
import type { Matiere } from '../ville/elements'
import { FormeVive } from './forme-vive'
import type { Perso } from './perso'
import type { Rendu } from './rendu'

/** Les rubans, et l'os d'où part chacun. Peu dans son dos : vu de derrière, ils cacheraient ses jambes. */
const DEPARTS = ['tete', 'tete', 'mainG', 'mainG', 'mainD', 'mainD', 'brasG', 'brasD', 'bassin', 'piedG', 'piedD'] as const
const MATIERES: readonly Matiere[] = ['encre', 'violet', 'encre', 'encre', 'violet']
/** Leur finesse : anneaux dans la longueur, points par anneau. */
const ANNEAUX = 12
const COTES = 5
const PAR_RUBAN = ANNEAUX * COTES
/** Après le numéro du fouet. */
const PREMIER_NUMERO = 49_410
/** Un ruban montre ce chemin-là, en secondes : court, pour ne pas venir se coller à la caméra. */
const [COURT, LONG] = [0.07, 0.155]
/** Ils ondulent de plus en plus vers la queue, de cette largeur, en mètres. */
const ONDE = 0.13
/** Images retenues : assez pour le plus long ruban, même à 240 images par seconde. */
const IMAGES = 64

interface Ruban {
  os: THREE.Object3D
  /** Son départ autour de l'os. */
  ecart: THREE.Vector3
  epais: number
  duree: number
  phase: number
  /** Les derniers endroits où il est passé : x, y, z. */
  passe: Float32Array
}

/** Des rubans d'encre arrachés à son corps par la vitesse : chacun suit le chemin d'un os, ondule et finit en pointe. */
export class Rubans {
  private readonly rubans: Ruban[]
  private readonly forme: FormeVive
  /** L'heure de chaque image retenue. La plus récente est à `tete`. */
  private readonly heures = new Float64Array(IMAGES)
  private tete = 0
  private retenues = 0
  private temps = 0

  constructor(rendu: Rendu, perso: Perso) {
    const tirage = hasard(97)
    const entre = (min: number, max: number) => min + (max - min) * tirage()
    this.rubans = DEPARTS.map((nom, i) => ({
      os: perso.os(nom),
      ecart: new THREE.Vector3(entre(-1, 1), entre(-1, 1), entre(-1, 1)).multiplyScalar(/main|pied|mollet|bras/.test(nom) ? 0.05 : 0.17),
      epais: /main|pied|mollet/.test(nom) ? entre(0.024, 0.042) : entre(0.026, 0.045),
      duree: entre(COURT, LONG),
      phase: i * 2.4,
      passe: new Float32Array(IMAGES * 3),
    }))
    const triangles: number[] = []
    for (let n = 0; n < DEPARTS.length; n++) {
      for (let a = 0; a < ANNEAUX - 1; a++) {
        for (let c = 0; c < COTES; c++) {
          const [i, j] = [n * PAR_RUBAN + a * COTES + c, n * PAR_RUBAN + a * COTES + ((c + 1) % COTES)]
          triangles.push(i, j, j + COTES, i, j + COTES, i + COTES)
        }
      }
    }
    this.forme = new FormeVive(rendu, DEPARTS.length * PAR_RUBAN, triangles, (sommet) => {
      const n = Math.floor(sommet / PAR_RUBAN)
      return { matiere: MATIERES[n % MATIERES.length]!, numero: PREMIER_NUMERO + n }
    })
  }

  effacer(): void {
    this.retenues = 0
    this.forme.montrer(0)
  }

  /** `force` : de 0, rien, à 1, toute leur longueur. */
  avancer(force: number, dt: number): void {
    if (force === 0) return this.effacer()
    if (dt > 0) this.retenir(dt)
    this.rubans.forEach((ruban, n) => this.tracer(ruban, n, force))
    this.forme.montrer(DEPARTS.length * (ANNEAUX - 1) * COTES * 2, true)
  }

  private retenir(dt: number): void {
    this.temps += dt
    this.tete = (this.tete + 1) % IMAGES
    this.retenues = Math.min(IMAGES, this.retenues + 1)
    this.heures[this.tete] = this.temps
    for (const { os, ecart, passe } of this.rubans) {
      POINT.setFromMatrixPosition(os.matrixWorld).add(ecart).toArray(passe, this.tete * 3)
    }
  }

  /** Où était le départ de ce ruban, à cet âge. S'il n'existait pas encore, son premier endroit connu. */
  private retrouver({ passe }: Ruban, age: number, cible: THREE.Vector3): void {
    const heure = this.temps - age
    let apres = this.tete
    for (let recul = 1; recul < this.retenues; recul++) {
      const avant = (this.tete - recul + IMAGES) % IMAGES
      if (this.heures[avant]! <= heure) {
        const part = (heure - this.heures[avant]!) / (this.heures[apres]! - this.heures[avant]! || 1)
        cible.fromArray(passe, avant * 3).lerp(POINT.fromArray(passe, apres * 3), part)
        return
      }
      apres = avant
    }
    cible.fromArray(passe, apres * 3)
  }

  private tracer(ruban: Ruban, n: number, force: number): void {
    const { positions, normales } = this.forme
    const { epais, duree, phase } = ruban
    for (let a = 0; a < ANNEAUX; a++) this.retrouver(ruban, (a / (ANNEAUX - 1)) * duree * force, CHEMIN[a]!)
    const long = CHEMIN[0]!.distanceTo(CHEMIN[ANNEAUX - 1]!)
    let place = n * PAR_RUBAN * 3
    for (let a = 0; a < ANNEAUX; a++) {
      const s = a / (ANNEAUX - 1)
      SENS.copy(CHEMIN[Math.max(0, a - 1)]!).sub(CHEMIN[Math.min(ANNEAUX - 1, a + 1)]!)
      if (SENS.lengthSq() < 1e-8) SENS.set(0, 0, 1)
      SENS.normalize()
      COTE.set(SENS.z, 0, -SENS.x)
      if (COTE.lengthSq() < 1e-3) COTE.set(1, 0, 0)
      COTE.normalize()
      DESSUS.crossVectors(SENS, COTE)
      const onde = ONDE * s * Math.min(1, long / 2)
      POINT.copy(CHEMIN[a]!)
      POINT.addScaledVector(COTE, Math.sin(s * 7 - this.temps * 31 + phase) * onde)
      POINT.addScaledVector(DESSUS, Math.cos(s * 6 - this.temps * 27 + phase * 1.7) * onde)
      // Il gonfle en sortant de son corps, puis s'effile. À l'arrêt, il rentre en lui.
      const rayon = epais * force * palier(0.15, 1.2, long) * Math.min(1, 0.3 + 3 * s) * (1 - s) ** 0.8
      for (let c = 0; c < COTES; c++) {
        const angle = (c / COTES) * Math.PI * 2
        NORMALE.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(DESSUS, Math.cos(angle))
        NORMALE.toArray(normales, place)
        NORMALE.multiplyScalar(rayon).add(POINT).toArray(positions, place)
        place += 3
      }
    }
  }
}

const vecteur = () => new THREE.Vector3()
const [POINT, SENS, COTE, DESSUS, NORMALE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const CHEMIN = Array.from({ length: ANNEAUX }, vecteur)
