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

/** Le bord d'un toit, d'un mur ou d'un muret : son milieu, sa direction, la moitié de sa longueur, et le côté du vide. */
export interface Arete extends PriseDeBarre {
  readonly nx: number
  readonly nz: number
}

/** Le bord d'un cylindre assez gros pour s'y tenir. */
interface Rond {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly rayon: number
}
const RAYON_DEBOUT = 0.6

/** Aucune prise ne se cherche plus loin que ça de lui : le plus long de ses élans, et de la marge. En mètres. */
const AUTOUR = 96
/** Il refait le tri quand il s'est éloigné de tant. */
const RETRIER = 16

/** Des prises de la même sorte : toutes celles de la ville, et celles qui sont autour de lui, dans le même ordre. */
class Rayon<P extends { x: number; z: number; demi?: number }> {
  readonly toutes: P[] = []
  proches: readonly P[] = []

  trier(x: number, z: number): void {
    this.proches = this.toutes.filter((prise) => {
      const portee = AUTOUR + RETRIER + (prise.demi ?? 0)
      return Math.abs(prise.x - x) < portee && Math.abs(prise.z - z) < portee
    })
  }
}

/**
 * Ce que la ville offre à ses mains, préparé pour les calculs.
 * Chaque liste ne montre que ce qui est autour de lui : une ville dix fois plus grande ne coûte pas plus cher.
 */
export class Prises {
  private readonly rayons = { barres: new Rayon<PriseDeBarre>(), poteaux: new Rayon<PriseDroite>(), gouttieres: new Rayon<PriseDroite>(), aretes: new Rayon<Arete>(), ronds: new Rayon<Rond>() }
  private x = Infinity
  private z = Infinity

  get barres(): readonly PriseDeBarre[] {
    return this.rayons.barres.proches
  }

  get poteaux(): readonly PriseDroite[] {
    return this.rayons.poteaux.proches
  }

  get gouttieres(): readonly PriseDroite[] {
    return this.rayons.gouttieres.proches
  }

  get aretes(): readonly Arete[] {
    return this.rayons.aretes.proches
  }

  get ronds(): readonly Rond[] {
    return this.rayons.ronds.proches
  }

  constructor(elements: readonly Element[]) {
    for (const element of elements) {
      const { x, y, z } = element
      const cap = enRadians(element.cap ?? 0)
      if (element.forme === 'barre') {
        this.rayons.barres.toutes.push({ x, y, z, axeX: Math.cos(cap), axeZ: -Math.sin(cap), demi: element.longueur / 2 })
      } else if (element.forme === 'cylindre' && element.prise) {
        const liste = element.prise === 'poteau' ? this.rayons.poteaux : this.rayons.gouttieres
        liste.toutes.push({ x, z, bas: y, haut: y + element.hauteur, rayon: element.rayon, nx: Math.sin(cap), nz: Math.cos(cap) })
      }
      if (!element.role && !element.fin) this.releverLesBords(element, cap)
    }
  }

  /** À appeler à chaque pas, là où il est. */
  suivre(x: number, z: number): void {
    if (Math.max(Math.abs(x - this.x), Math.abs(z - this.z)) < RETRIER) return
    this.x = x
    this.z = z
    for (const rayon of Object.values(this.rayons)) rayon.trier(x, z)
  }

  private releverLesBords(element: Element, cap: number): void {
    if (element.forme === 'barre') return
    const { x, z, hauteur } = element
    const y = element.y + hauteur
    if (element.forme === 'cylindre') {
      if (element.rayon >= RAYON_DEBOUT) this.rayons.ronds.toutes.push({ x, y, z, rayon: element.rayon })
      return
    }
    // Une pente n'a qu'un bord : tout en haut.
    const { largeur, profondeur } = element
    for (const quart of element.forme === 'pente' ? [0] : [0, 1, 2, 3]) {
      const angle = cap + (quart * Math.PI) / 2
      const [nx, nz] = [Math.sin(angle), Math.cos(angle)]
      const [recul, demi] = quart % 2 === 0 ? [profondeur / 2, largeur / 2] : [largeur / 2, profondeur / 2]
      this.rayons.aretes.toutes.push({ x: x + nx * recul, y, z: z + nz * recul, axeX: nz, axeZ: -nx, demi, nx, nz })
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
