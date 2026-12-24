import { enRadians } from '../commun/maths'
import type { Element } from '../ville/elements'

/** Une barre horizontale : son milieu, la direction de son axe, et la moitié de sa longueur. */
export interface PriseDeBarre {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly axeX: number
  readonly axeZ: number
  readonly demi: number
}

/** Un poteau ou une gouttière. `nx, nz` : direction vers laquelle est tourné le mur derrière une gouttière. */
export interface PriseDroite {
  readonly x: number
  readonly z: number
  readonly bas: number
  readonly haut: number
  readonly rayon: number
  readonly nx: number
  readonly nz: number
}

/** Tout ce que la ville offre à ses mains, préparé pour les calculs. */
export class Prises {
  readonly barres: PriseDeBarre[] = []
  readonly poteaux: PriseDroite[] = []
  readonly gouttieres: PriseDroite[] = []

  constructor(elements: readonly Element[]) {
    for (const element of elements) {
      const { x, y, z } = element
      const cap = enRadians(element.cap ?? 0)
      if (element.forme === 'barre') {
        this.barres.push({ x, y, z, axeX: Math.cos(cap), axeZ: -Math.sin(cap), demi: element.longueur / 2 })
      } else if (element.forme === 'cylindre' && element.prise) {
        const liste = element.prise === 'poteau' ? this.poteaux : this.gouttieres
        liste.push({ x, z, bas: y, haut: y + element.hauteur, rayon: element.rayon, nx: Math.sin(cap), nz: Math.cos(cap) })
      }
    }
  }
}

/** Ce qu'il touche ou tient en ce moment : un mur, un rebord, une barre… Chaque mouvement y note ce qui le concerne. */
export interface Appui {
  /** Direction vers laquelle le mur est tourné. Pour une barre, l'opposé de celle où il se balance. */
  nx: number
  nz: number
  /** Là où ses mains se posent. Pour un poteau ou une gouttière, son axe. */
  x: number
  y: number
  z: number
  /** L'épaisseur d'un poteau ou d'une gouttière, du centre au bord. */
  rayon: number
  /** Son angle autour d'une barre ou d'un poteau, en radians, et sa vitesse de rotation. */
  angle: number
  rotation: number
  /** La vitesse qu'il avait en arrivant, pour la retrouver en repartant. */
  allure: number
  /** Les deux bouts d'un poteau ou d'une gouttière. */
  bas: number
  haut: number
  /** Il y a la place de monter sur le rebord. */
  libre: boolean
}

export const sansAppui = (): Appui => ({
  nx: 0,
  nz: 1,
  x: 0,
  y: 0,
  z: 0,
  rayon: 0,
  angle: 0,
  rotation: 0,
  allure: 0,
  bas: 0,
  haut: 0,
  libre: false,
})
