import * as THREE from 'three'
import type { Moule } from '../moule'

/** Un point du corps au repos, en mètres : x à sa gauche, y en haut, z devant lui. */
export type Point = readonly [x: number, y: number, z: number]
/** Les os qui portent ce point, et de quelle part. */
export type Porteurs = Readonly<Record<string, number>>

/** Une tranche d'un tube : son milieu, ses deux rayons (de côté, et d'avant en arrière), et ce qui la porte. */
export interface Tranche {
  en: Point
  large: number
  epais?: number
  /** `cote` : de -1, à sa droite, à 1, à sa gauche. */
  os: Porteurs | ((cote: number) => Porteurs)
}

/** La trace d'une pièce : son numéro, et 256 de plus pour des cheveux (voir `TRAITS` dans `moule.ts`). */
const CHEVEUX = 256

/**
 * De quoi coudre un corps léger sur le squelette que tous partagent : des tubes, des boules et des calottes.
 * Chaque pièce a sa couleur, et son contour à l'encre. Un corps entier fait dix fois moins de triangles qu'un mannequin.
 */
export class Couture {
  private readonly positions: number[] = []
  private readonly normales: number[] = []
  private readonly os: number[] = []
  private readonly poids: number[] = []
  private readonly matieres: number[] = []
  private readonly numeros: number[] = []
  private readonly triangles: number[] = []
  private readonly rangs: ReadonlyMap<string, number>
  private couleur = 0
  private numero = 0
  private pieces = 0

  constructor(moule: Moule) {
    this.rangs = new Map(moule.os.map((nom, rang) => [nom, rang]))
  }

  /** Une nouvelle pièce commence, de cette couleur. Deux pièces qui se touchent ont un trait entre elles. */
  piece(couleur: number, cheveux = false): this {
    this.couleur = couleur
    this.numero = (this.pieces++ % 120) + 1 + (cheveux ? CHEVEUX : 0)
    return this
  }

  /** La même pièce continue, d'une autre couleur : une rayure, une couture. */
  teindre(couleur: number): this {
    this.couleur = couleur
    return this
  }

  /** Un tube qui passe par ces tranches, fermé aux deux bouts. */
  tube(tranches: readonly Tranche[], cotes = 10): this {
    const anneaux = tranches.map(({ en, large, epais = large, os }, n) => {
      const [avant, apres] = [tranches[Math.max(0, n - 1)]!.en, tranches[Math.min(tranches.length - 1, n + 1)]!.en]
      AXE.set(apres[0] - avant[0], apres[1] - avant[1], apres[2] - avant[2]).normalize()
      COTE.crossVectors(AXE, DEVANT).normalize()
      FACE.crossVectors(COTE, AXE)
      return Array.from({ length: cotes }, (_, i) => {
        const [s, c] = [Math.sin((i / cotes) * 2 * Math.PI), Math.cos((i / cotes) * 2 * Math.PI)]
        P.set(...en).addScaledVector(COTE, s * large).addScaledVector(FACE, c * epais)
        N.set(0, 0, 0).addScaledVector(COTE, s / Math.max(large, 1e-4)).addScaledVector(FACE, c / Math.max(epais, 1e-4))
        return this.sommet(P, N.normalize(), porter(os, s))
      })
    })
    for (let n = 1; n < anneaux.length; n++) {
      for (let i = 0; i < cotes; i++) {
        const j = (i + 1) % cotes
        this.quatre(anneaux[n - 1]![i]!, anneaux[n]![i]!, anneaux[n]![j]!, anneaux[n - 1]![j]!)
      }
    }
    for (const [bout, voisin] of [[0, 1], [tranches.length - 1, tranches.length - 2]] as const) {
      const [{ en, large, epais = large, os }, autre] = [tranches[bout]!, tranches[voisin]!.en]
      if (Math.min(large, epais) < 0.004) continue
      N.set(en[0] - autre[0], en[1] - autre[1], en[2] - autre[2]).normalize()
      const milieu = this.sommet(P.set(...en), N, porter(os, 0))
      for (let i = 0; i < cotes; i++) this.trois(milieu, anneaux[bout]![i]!, anneaux[bout]![(i + 1) % cotes]!)
    }
    return this
  }

  /** Une boule, étirée comme on veut. `os` peut dépendre de l'endroit. */
  boule(milieu: Point, rayons: Point, os: Porteurs | ((x: number, y: number, z: number) => Porteurs), tours = 12, etages = 8): this {
    return this.calotte(milieu, rayons, os, () => Math.PI, tours, etages)
  }

  /** Le haut d'une boule. `jusque` : l'angle où elle s'arrête, depuis le sommet, selon le côté : 0 devant, π derrière. */
  calotte(milieu: Point, rayons: Point, os: Porteurs | ((x: number, y: number, z: number) => Porteurs), jusque: (cote: number) => number, tours = 18, etages = 7): this {
    const grille = Array.from({ length: etages + 1 }, (_, j) =>
      Array.from({ length: tours }, (_, i) => {
        const angle = (i / tours) * 2 * Math.PI
        const haut = (j / etages) * jusque(Math.abs(angle > Math.PI ? angle - 2 * Math.PI : angle))
        const [a, b, c] = [Math.sin(haut) * Math.sin(angle), Math.cos(haut), Math.sin(haut) * Math.cos(angle)]
        P.set(milieu[0] + a * rayons[0], milieu[1] + b * rayons[1], milieu[2] + c * rayons[2])
        N.set(a / rayons[0], b / rayons[1], c / rayons[2]).normalize()
        return this.sommet(P, N, typeof os === 'function' ? os(P.x, P.y, P.z) : os)
      }),
    )
    for (let j = 1; j <= etages; j++) {
      for (let i = 0; i < tours; i++) {
        const suivant = (i + 1) % tours
        this.quatre(grille[j - 1]![i]!, grille[j]![i]!, grille[j]![suivant]!, grille[j - 1]![suivant]!)
      }
    }
    return this
  }

  terminer(): THREE.BufferGeometry {
    const forme = new THREE.BufferGeometry()
    forme.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    forme.setAttribute('normal', new THREE.Float32BufferAttribute(this.normales, 3))
    forme.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.os, 4))
    forme.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.poids, 4))
    forme.setAttribute('matiere', new THREE.Uint8BufferAttribute(this.matieres, 1))
    forme.setAttribute('numero', new THREE.Uint16BufferAttribute(this.numeros, 1))
    forme.setIndex(this.triangles)
    return forme
  }

  private sommet({ x, y, z }: THREE.Vector3, normale: THREE.Vector3, os: Porteurs): number {
    this.positions.push(x, y, z)
    this.normales.push(normale.x, normale.y, normale.z)
    const porteurs = Object.entries(os).filter(([, part]) => part > 0).slice(0, 4)
    const total = porteurs.reduce((somme, [, part]) => somme + part, 0)
    for (let i = 0; i < 4; i++) {
      const [nom, part] = porteurs[i] ?? ['', 0]
      const rang = nom ? this.rangs.get(nom) : 0
      if (rang === undefined) throw new Error(`Os introuvable : ${nom}`)
      this.os.push(rang)
      this.poids.push(part / total)
    }
    this.matieres.push(this.couleur)
    this.numeros.push(this.numero)
    return this.numeros.length - 1
  }

  private quatre(a: number, b: number, c: number, d: number): void {
    this.trois(a, b, c)
    this.trois(a, c, d)
  }

  /** Tourne le triangle du bon côté : celui que montrent ses normales. */
  private trois(a: number, b: number, c: number): void {
    const lire = (cible: THREE.Vector3, de: readonly number[], n: number) => cible.set(de[n * 3]!, de[n * 3 + 1]!, de[n * 3 + 2]!)
    lire(A, this.positions, a)
    lire(B, this.positions, b).sub(A)
    lire(C, this.positions, c).sub(A)
    B.cross(C)
    if (B.lengthSq() < 1e-14) return
    const dehors = [a, b, c].reduce((somme, n) => somme + B.dot(lire(C, this.normales, n)), 0) >= 0
    if (dehors) this.triangles.push(a, b, c)
    else this.triangles.push(a, c, b)
  }
}

const porter = (os: Tranche['os'], cote: number): Porteurs => (typeof os === 'function' ? os(cote) : os)

const vecteur = () => new THREE.Vector3()
const [A, B, C, P, N, AXE, COTE, FACE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const DEVANT = new THREE.Vector3(0, 0, 1)
