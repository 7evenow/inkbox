import * as THREE from 'three'
import { palier } from '../commun/maths'
import { FormeVive } from './forme-vive'
import type { Rendu } from './rendu'

/** Les filets qui partent de ses doigts : leur épaisseur, en mètres, la place de leur boucle autour du chemin, et leur matière. */
const FILETS = [
  { epais: 0.013, tour: 0, large: 0.03, violet: false },
  { epais: 0.007, tour: 2.1, large: 0.075, violet: false },
  { epais: 0.009, tour: 4.2, large: 0.055, violet: true },
  { epais: 0.005, tour: 5.3, large: 0.11, violet: false },
] as const
const [ANNEAUX, COTES] = [30, 5]
const PAR_FILET = ANNEAUX * COTES
/** Ils s'enroulent de tant de tours, et tournent à cette vitesse, en radians par seconde. */
const [TOURS, TOURNE] = [0.8, 5]
/** Après les numéros du rail. */
const PREMIER_NUMERO = 49_420

/** De fins filets d'encre quittent ses doigts, s'enroulent les uns autour des autres, et se rejoignent là où naît le rail. */
export class FiletsDeLaMain {
  private readonly forme: FormeVive
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())

  constructor(rendu: Rendu) {
    const triangles: number[] = []
    for (let n = 0; n < FILETS.length; n++) {
      for (let a = 0; a < ANNEAUX - 1; a++) {
        for (let c = 0; c < COTES; c++) {
          const [i, j] = [n * PAR_FILET + a * COTES + c, n * PAR_FILET + a * COTES + ((c + 1) % COTES)]
          triangles.push(i, j + COTES, j, i, i + COTES, j + COTES)
        }
      }
    }
    this.forme = new FormeVive(rendu, FILETS.length * PAR_FILET, triangles, (sommet) => {
      const n = Math.floor(sommet / PAR_FILET)
      return { matiere: FILETS[n]!.violet ? 'violet' : 'encre', numero: PREMIER_NUMERO + n }
    })
  }

  cacher(): void {
    this.forme.montrer(0)
  }

  /**
   * De la main au rail, en passant par deux points qui courbent leur chemin.
   * `sortie` : de 0 à 1, jusqu'où ils ont jailli. `racine` : de 0 à 1, d'où ils partent encore quand sa main se ferme.
   */
  tracer(main: THREE.Vector3, vers: THREE.Vector3, avant: THREE.Vector3, rail: THREE.Vector3, sortie: number, racine: number, temps: number): void {
    const { positions, normales } = this.forme
    let place = 0
    FILETS.forEach(({ epais, tour, large }, n) => {
      this.points.forEach((point, a) => {
        const part = a / (ANNEAUX - 1)
        const s = racine + (sortie - racine) * part
        courbe(point, main, vers, avant, rail, s)
        courbe(SENS, main, vers, avant, rail, Math.min(1, s + 0.02)).sub(point)
        if (SENS.lengthSq() < 1e-10) SENS.set(0, 0, 1)
        travers()
        // Écartés de l'épaisseur de ses doigts, ils s'ouvrent, puis se rejoignent.
        const ouvre = 0.025 * (1 - s) + large * Math.sin(Math.PI * s) ** 1.3 * (0.75 + 0.25 * Math.sin(temps * 3.1 + n * 2))
        const angle = tour + s * TOURS * Math.PI * 2 - temps * TOURNE
        point.addScaledVector(COTE, Math.sin(angle) * ouvre).addScaledVector(DESSUS, Math.cos(angle) * ouvre)
      })
      this.points.forEach((point, a) => {
        const part = a / (ANNEAUX - 1)
        SENS.subVectors(this.points[Math.min(ANNEAUX - 1, a + 1)]!, this.points[Math.max(0, a - 1)]!)
        if (SENS.lengthSq() < 1e-10) SENS.set(0, 0, 1)
        travers()
        // Des pleins et des déliés, comme à la plume, et une pointe tant qu'il n'a pas touché.
        const plume = 0.65 + 0.55 * Math.sin(part * 9 - temps * 16 + n * 1.7)
        const pointe = Math.min(1, part * 7 + 0.6) * (sortie < 1 ? palier(1, 0.7, part) : 1) * (racine > 0 ? palier(0, 0.3, part) : 1)
        for (let c = 0; c < COTES; c++) {
          const angle = (c / COTES) * Math.PI * 2
          N.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(DESSUS, Math.cos(angle))
          N.toArray(normales, place)
          N.multiplyScalar(epais * plume * pointe).add(point).toArray(positions, place)
          place += 3
        }
      })
    })
    this.forme.montrer(FILETS.length * (ANNEAUX - 1) * COTES * 2, true)
  }
}

/** Une courbe de Bézier : elle part de `a` vers `b`, et arrive en `d` depuis `c`. */
function courbe(but: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, s: number): THREE.Vector3 {
  const r = 1 - s
  return but.set(0, 0, 0).addScaledVector(a, r * r * r).addScaledVector(b, 3 * r * r * s).addScaledVector(c, 3 * r * s * s).addScaledVector(d, s * s * s)
}

/** Deux directions en travers de `SENS`. */
function travers(): void {
  SENS.normalize()
  COTE.set(SENS.z, 0, -SENS.x)
  if (COTE.lengthSq() < 1e-6) COTE.set(1, 0, 0)
  COTE.normalize()
  DESSUS.crossVectors(SENS, COTE)
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DESSUS, N] = [vecteur(), vecteur(), vecteur(), vecteur()]
