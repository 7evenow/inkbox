import * as THREE from 'three'
import { palier } from '../commun/maths'
import type { Matiere } from '../ville/elements'
import { FormeVive } from './forme-vive'
import type { Perso } from './perso'
import type { Rendu } from './rendu'

export interface Filet {
  matiere: Matiere
  epais: number
  duree: number
  cote: number
  haut: number
  debut: number
  phase: number
}
/** Le gros du corps, son reflet violet, puis deux mèches qui s'en détachent. Décalages en mètres. */
export const DU_CORPS: readonly Filet[] = [
  { matiere: 'encre', epais: 0.2, duree: 0.135, cote: 0, haut: 0, debut: 0, phase: 0 },
  { matiere: 'violet', epais: 0.07, duree: 0.12, cote: 0.04, haut: 0.17, debut: 0.12, phase: 0 },
  { matiere: 'encre', epais: 0.1, duree: 0.12, cote: 0.26, haut: 0.03, debut: 0.2, phase: 1.1 },
  { matiere: 'encre', epais: 0.09, duree: 0.105, cote: -0.24, haut: 0.03, debut: 0.25, phase: -1.1 },
]
export const DES_PIEDS: readonly Filet[] = [
  { matiere: 'encre', epais: 0.105, duree: 0.085, cote: 0, haut: 0, debut: 0, phase: 0 },
  { matiere: 'violet', epais: 0.038, duree: 0.075, cote: 0.02, haut: 0.088, debut: 0.12, phase: 0 },
]
export const DES_MAINS: readonly Filet[] = DES_PIEDS.map((filet) => ({ ...filet, epais: filet.epais * 0.75, haut: filet.haut * 0.75, duree: filet.duree * 0.7 }))
const [ANNEAUX, COTES, IMAGES] = [22, 8, 64]
const PAR_FILET = ANNEAUX * COTES
const PREMIER_NUMERO = 49_410
/** Elle ondule vers la pointe, de cette largeur, et descend vers ce sur quoi il court. En mètres. */
const ONDE = 0.24

/** Elle s'effile du corps à la pointe. */
const profil = (s: number): number => (1 - s) ** 0.75 * (1 + 0.5 * s)

/** Le bas de son corps en encre : une coulée qui part de sa ceinture, suit son chemin et finit en pointe. */
export class Coulee {
  private readonly forme: FormeVive
  private readonly os: THREE.Object3D
  private readonly passe = Array.from({ length: IMAGES }, () => new THREE.Vector3())
  private readonly heures = new Float64Array(IMAGES)
  private tete = 0
  private retenues = 0
  private temps = 0

  constructor(rendu: Rendu, perso: Perso, nom: string, private readonly filets: readonly Filet[], private readonly descend: number, rang: number) {
    this.os = perso.os(nom)
    const triangles: number[] = []
    for (let n = 0; n < this.filets.length; n++) {
      for (let a = 0; a < ANNEAUX - 1; a++) {
        for (let c = 0; c < COTES; c++) {
          const [i, j] = [n * PAR_FILET + a * COTES + c, n * PAR_FILET + a * COTES + ((c + 1) % COTES)]
          triangles.push(i, j, j + COTES, i, j + COTES, i + COTES)
        }
      }
    }
    this.forme = new FormeVive(rendu, this.filets.length * PAR_FILET, triangles, (sommet) => {
      const n = Math.floor(sommet / PAR_FILET)
      return { matiere: this.filets[n]!.matiere, numero: PREMIER_NUMERO + rang * 2 + (n === 1 ? 1 : 0) }
    })
  }

  effacer(): void {
    this.retenues = 0
    this.forme.montrer(0)
  }

  /** `dessus` : la direction qui s'éloigne de ce sur quoi il court. */
  avancer(force: number, dessus: THREE.Vector3, dt: number): void {
    if (force === 0) return this.effacer()
    if (dt > 0) {
      this.temps += dt
      this.tete = (this.tete + 1) % IMAGES
      this.retenues = Math.min(IMAGES, this.retenues + 1)
      this.heures[this.tete] = this.temps
      this.passe[this.tete]!.setFromMatrixPosition(this.os.matrixWorld)
    }
    this.filets.forEach((filet, n) => this.tracer(filet, n, force, dessus))
    this.forme.montrer(this.filets.length * (ANNEAUX - 1) * COTES * 2, true)
  }

  private retrouver(age: number, cible: THREE.Vector3): void {
    const heure = this.temps - age
    let apres = this.tete
    for (let recul = 1; recul < this.retenues; recul++) {
      const avant = (this.tete - recul + IMAGES) % IMAGES
      if (this.heures[avant]! <= heure) {
        const part = (heure - this.heures[avant]!) / (this.heures[apres]! - this.heures[avant]! || 1)
        cible.copy(this.passe[avant]!).lerp(this.passe[apres]!, part)
        return
      }
      apres = avant
    }
    cible.copy(this.passe[apres]!)
  }

  private tracer({ epais, duree, cote, haut, debut, phase }: Filet, n: number, force: number, dessus: THREE.Vector3): void {
    const { positions, normales } = this.forme
    for (let a = 0; a < ANNEAUX; a++) {
      const s = a / (ANNEAUX - 1)
      this.retrouver((debut + (1 - debut) * s) * duree * force, CHEMIN[a]!)
    }
    const long = CHEMIN[0]!.distanceTo(CHEMIN[ANNEAUX - 1]!)
    for (let a = 0; a < ANNEAUX; a++) {
      const s = debut + (1 - debut) * (a / (ANNEAUX - 1))
      SENS.copy(CHEMIN[Math.max(0, a - 1)]!).sub(CHEMIN[Math.min(ANNEAUX - 1, a + 1)]!)
      if (SENS.lengthSq() < 1e-8) SENS.copy(dessus)
      SENS.normalize()
      COTE.crossVectors(dessus, SENS)
      if (COTE.lengthSq() < 1e-3) COTE.set(1, 0, 0)
      COTE.normalize()
      HAUT.crossVectors(SENS, COTE)
      const onde = ONDE * s * s * Math.min(1, long / 2)
      const ecarte = palier(0.05, 0.75, s)
      const place = PLACES[a]!.copy(CHEMIN[a]!)
      place.addScaledVector(COTE, Math.sin(s * 6.5 - this.temps * 26 + phase * 0.6) * onde + cote * ecarte * 1.6)
      place.addScaledVector(HAUT, Math.cos(s * 5 - this.temps * 21 + phase) * onde * 0.5 + haut * profil(s))
      place.addScaledVector(dessus, -this.descend * palier(0, 0.7, s))
    }
    let k = n * PAR_FILET * 3
    for (let a = 0; a < ANNEAUX; a++) {
      const t = a / (ANNEAUX - 1)
      SENS.copy(PLACES[Math.max(0, a - 1)]!).sub(PLACES[Math.min(ANNEAUX - 1, a + 1)]!)
      if (SENS.lengthSq() < 1e-8) SENS.copy(dessus)
      SENS.normalize()
      COTE.crossVectors(dessus, SENS)
      if (COTE.lengthSq() < 1e-3) COTE.set(1, 0, 0)
      COTE.normalize()
      HAUT.crossVectors(SENS, COTE)
      const entree = n === 0 ? 0.95 + 0.2 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) : Math.min(1, t * 4)
      const rayon = epais * force * entree * profil(t)
      for (let c = 0; c < COTES; c++) {
        const angle = (c / COTES) * Math.PI * 2
        NORMALE.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(HAUT, Math.cos(angle))
        NORMALE.toArray(normales, k)
        POINT.copy(PLACES[a]!).addScaledVector(COTE, Math.sin(angle) * rayon * 1.15).addScaledVector(HAUT, Math.cos(angle) * rayon * 0.8)
        POINT.toArray(positions, k)
        k += 3
      }
    }
  }
}

const vecteur = () => new THREE.Vector3()
const [POINT, SENS, COTE, HAUT, NORMALE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const CHEMIN = Array.from({ length: ANNEAUX }, vecteur)
const PLACES = Array.from({ length: ANNEAUX }, vecteur)
