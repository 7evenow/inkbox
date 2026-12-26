import * as THREE from 'three'
import { FormeVive } from '../../../affichage/forme-vive'
import type { Rendu } from '../../../affichage/rendu'
import { palier } from '../../../commun/maths'
import { enrober, enTravers, trianglesDeFils } from './fils'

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
    this.forme = new FormeVive(rendu, FILETS.length * PAR_FILET, trianglesDeFils(FILETS.length, ANNEAUX, COTES), (sommet) => {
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
        enTravers(SENS, COTE, DESSUS)
        // Écartés de l'épaisseur de ses doigts, ils s'ouvrent, puis se rejoignent.
        const ouvre = 0.025 * (1 - s) + large * Math.sin(Math.PI * s) ** 1.3 * (0.75 + 0.25 * Math.sin(temps * 3.1 + n * 2))
        const angle = tour + s * TOURS * Math.PI * 2 - temps * TOURNE
        point.addScaledVector(COTE, Math.sin(angle) * ouvre).addScaledVector(DESSUS, Math.cos(angle) * ouvre)
      })
      // Des pleins et des déliés, comme à la plume, et une pointe tant qu'il n'a pas touché.
      const plume = (part: number) => 0.65 + 0.55 * Math.sin(part * 9 - temps * 16 + n * 1.7)
      const pointe = (part: number) => Math.min(1, part * 7 + 0.6) * (sortie < 1 ? palier(1, 0.7, part) : 1) * (racine > 0 ? palier(0, 0.3, part) : 1)
      place = enrober(this.points, COTES, (part) => epais * plume(part) * pointe(part), positions, normales, place)
    })
    this.forme.montrer(FILETS.length * (ANNEAUX - 1) * COTES * 2, true)
  }
}

/** Une courbe de Bézier : elle part de `a` vers `b`, et arrive en `d` depuis `c`. */
function courbe(but: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, s: number): THREE.Vector3 {
  const r = 1 - s
  return but.set(0, 0, 0).addScaledVector(a, r * r * r).addScaledVector(b, 3 * r * r * s).addScaledVector(c, 3 * r * s * s).addScaledVector(d, s * s * s)
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DESSUS] = [vecteur(), vecteur(), vecteur()]
