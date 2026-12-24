import * as THREE from 'three'
import { borner, enRadians } from '../commun/maths'
import type { Element, Ville } from '../ville/elements'
import { numeroDeMatiere } from './palette'

/** Largeur visée pour une travée de fenêtres, en mètres. */
const TRAVEE = 3.3
/** À partir de cette distance, les immeubles se fondent dans l'air. */
const DEBUT_DE_LA_BRUME = 70

type Point = readonly [number, number, number]

/** Accumule des faces, puis en fait un seul objet : tout le décor se dessine d'un coup. */
class Ebauche {
  private readonly positions: number[] = []
  private readonly normales: number[] = []
  private readonly surfaces: number[] = []
  private readonly details: number[] = []
  private readonly triangles: number[] = []
  private matiere = 0
  private numero = 0
  private loin = 0
  private origine: Point = [0, 0, 0]
  private cos = 1
  private sin = 0

  commencer(element: Element, numero: number, loin: number): void {
    const cap = enRadians(element.cap ?? 0)
    this.matiere = numeroDeMatiere(element.matiere)
    this.numero = numero
    this.loin = loin
    this.origine = [element.x, element.y, element.z]
    this.cos = Math.cos(cap)
    this.sin = Math.sin(cap)
  }

  sommet([x, y, z]: Point, [nx, ny, nz]: Point, u: number, v: number, fenetres = 0): number {
    const { cos, sin, origine } = this
    this.positions.push(origine[0] + x * cos + z * sin, origine[1] + y, origine[2] - x * sin + z * cos)
    this.normales.push(nx * cos + nz * sin, ny, -nx * sin + nz * cos)
    this.surfaces.push(u, v)
    this.details.push(this.matiere, this.numero, fenetres, this.loin)
    return this.positions.length / 3 - 1
  }

  triangle(a: number, b: number, c: number): void {
    this.triangles.push(a, b, c)
  }

  /** Un rectangle : un coin, ses deux côtés, et sa taille. `duHaut` : mesure les hauteurs depuis le haut. */
  face(coin: Point, u: Point, v: Point, largeur: number, hauteur: number, fenetres = 0): void {
    const normale: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const coins = [
      [0, 0],
      [largeur, 0],
      [largeur, hauteur],
      [0, hauteur],
    ].map(([a = 0, b = 0]) =>
      this.sommet(
        [coin[0] + u[0] * a + v[0] * b, coin[1] + u[1] * a + v[1] * b, coin[2] + u[2] * a + v[2] * b],
        normale,
        a,
        b - hauteur,
        fenetres,
      ),
    ) as [number, number, number, number]
    this.triangle(coins[0], coins[1], coins[2])
    this.triangle(coins[0], coins[2], coins[3])
  }

  terminer(): THREE.BufferGeometry {
    const geometrie = new THREE.BufferGeometry()
    geometrie.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometrie.setAttribute('normal', new THREE.Float32BufferAttribute(this.normales, 3))
    geometrie.setAttribute('surface', new THREE.Float32BufferAttribute(this.surfaces, 2))
    const details = new THREE.InterleavedBuffer(new Float32Array(this.details), 4)
    for (const [i, nom] of ['matiere', 'numero', 'fenetres', 'loin'].entries()) {
      geometrie.setAttribute(nom, new THREE.InterleavedBufferAttribute(details, 1, i))
    }
    geometrie.setIndex(this.triangles)
    return geometrie
  }
}

const HAUT: Point = [0, 1, 0]

function dessinerBoite(ebauche: Ebauche, element: Extract<Element, { forme: 'boite' }>): void {
  const a = element.largeur / 2
  const b = element.profondeur / 2
  const h = element.hauteur
  const travee = (largeur: number) => (element.matiere === 'immeuble' ? largeur / Math.max(1, Math.round(largeur / TRAVEE)) : 0)
  ebauche.face([-a, 0, b], [1, 0, 0], HAUT, 2 * a, h, travee(2 * a))
  ebauche.face([a, 0, -b], [-1, 0, 0], HAUT, 2 * a, h, travee(2 * a))
  ebauche.face([a, 0, b], [0, 0, -1], HAUT, 2 * b, h, travee(2 * b))
  ebauche.face([-a, 0, -b], [0, 0, 1], HAUT, 2 * b, h, travee(2 * b))
  ebauche.face([-a, h, b], [1, 0, 0], [0, 0, -1], 2 * a, 2 * b)
  if (element.y > 0) ebauche.face([-a, 0, -b], [1, 0, 0], [0, 0, 1], 2 * a, 2 * b)
}

function dessinerPente(ebauche: Ebauche, element: Extract<Element, { forme: 'pente' }>): void {
  const a = element.largeur / 2
  const b = element.profondeur / 2
  const h = element.hauteur
  const longueur = Math.hypot(h, 2 * b)
  ebauche.face([a, 0, -b], [-1, 0, 0], [0, h / longueur, (2 * b) / longueur], 2 * a, longueur)
  ebauche.face([-a, 0, b], [1, 0, 0], HAUT, 2 * a, h)
  for (const cote of [1, -1] as const) {
    const normale: Point = [cote, 0, 0]
    const pied = ebauche.sommet([cote * a, 0, -b], normale, 0, 0)
    const talon = ebauche.sommet([cote * a, 0, b], normale, 2 * b, 0)
    const crete = ebauche.sommet([cote * a, h, b], normale, 2 * b, h)
    if (cote > 0) ebauche.triangle(talon, pied, crete)
    else ebauche.triangle(pied, talon, crete)
  }
}

function dessinerCylindre(ebauche: Ebauche, element: Extract<Element, { forme: 'cylindre' }>): void {
  const { rayon, hauteur } = element
  const cotes = rayon < 0.3 ? 12 : 32
  const tour = (i: number): [number, number] => [Math.sin((i / cotes) * Math.PI * 2), Math.cos((i / cotes) * Math.PI * 2)]
  const centre = ebauche.sommet([0, hauteur, 0], HAUT, 0, 0)
  for (let i = 0; i < cotes; i++) {
    const [sommets, dessus] = [i, i + 1].reduce<[number[], number[]]>(
      ([cote, couvercle], j) => {
        const [s, c] = tour(j)
        const u = (j / cotes) * Math.PI * 2 * rayon
        cote.push(ebauche.sommet([s * rayon, 0, c * rayon], [s, 0, c], u, 0), ebauche.sommet([s * rayon, hauteur, c * rayon], [s, 0, c], u, hauteur))
        couvercle.push(ebauche.sommet([s * rayon, hauteur, c * rayon], HAUT, s * rayon, c * rayon))
        return [cote, couvercle]
      },
      [[], []],
    )
    const [bas, haut, basSuivant, hautSuivant] = sommets as [number, number, number, number]
    ebauche.triangle(bas, basSuivant, hautSuivant)
    ebauche.triangle(bas, hautSuivant, haut)
    ebauche.triangle(centre, dessus[0]!, dessus[1]!)
  }
}

function dessinerBarre(ebauche: Ebauche, { longueur, rayon }: Extract<Element, { forme: 'barre' }>): void {
  const cotes = 14
  const bouts = [-longueur / 2, longueur / 2] as const
  const tour = (i: number): [number, number] => [Math.sin((i / cotes) * Math.PI * 2), Math.cos((i / cotes) * Math.PI * 2)]
  for (let i = 0; i < cotes; i++) {
    const coins = [i, i + 1].flatMap((j) => {
      const [s, c] = tour(j)
      return bouts.map((x) => ebauche.sommet([x, s * rayon, c * rayon], [0, s, c], x, (j / cotes) * Math.PI * 2 * rayon))
    }) as [number, number, number, number]
    ebauche.triangle(coins[0], coins[1], coins[3])
    ebauche.triangle(coins[0], coins[3], coins[2])
    for (const x of bouts) {
      const normale: Point = [Math.sign(x), 0, 0]
      const [a, b] = [tour(i), tour(i + 1)].map(([s, c]) => ebauche.sommet([x, s * rayon, c * rayon], normale, c * rayon, s * rayon)) as [number, number]
      const centre = ebauche.sommet([x, 0, 0], normale, 0, 0)
      if (x > 0) ebauche.triangle(centre, b, a)
      else ebauche.triangle(centre, a, b)
    }
  }
}

/** Le grillage est ajouré : il se dessine à part, après tout le reste. */
export function construireGrillage(ville: Ville): THREE.BufferGeometry {
  const ebauche = new Ebauche()
  ville.elements.forEach((element, i) => {
    if (element.matiere !== 'grillage' || element.forme !== 'boite') return
    const { largeur, hauteur, profondeur } = element
    ebauche.commencer(element, i + 1, 0)
    if (largeur > profondeur) ebauche.face([-largeur / 2, 0, 0], [1, 0, 0], HAUT, largeur, hauteur)
    else ebauche.face([0, 0, -profondeur / 2], [0, 0, 1], HAUT, profondeur, hauteur)
  })
  return ebauche.terminer()
}

/** Construit la forme de toute la ville à partir de sa liste d'éléments. */
export function construireDecor({ elements, depart }: Ville): THREE.BufferGeometry {
  return dessinerElements(elements, 1, (element) => {
    const distance = Math.hypot(element.x - depart.x, element.z - depart.z)
    return borner((distance - DEBUT_DE_LA_BRUME) / 260, 0, 0.72)
  })
}

/**
 * Réunit des éléments en une seule forme. Chacun reçoit un numéro, à partir de `premier` :
 * un trait à l'encre sépare deux numéros différents. `loin` dit combien il se fond dans l'air.
 */
export function dessinerElements(elements: readonly Element[], premier: number, loin: (element: Element) => number): THREE.BufferGeometry {
  const ebauche = new Ebauche()
  elements.forEach((element, i) => {
    if (element.role === 'invisible' || element.role === 'limite' || element.matiere === 'grillage') return
    ebauche.commencer(element, premier + i, loin(element))
    if (element.forme === 'boite') dessinerBoite(ebauche, element)
    else if (element.forme === 'pente') dessinerPente(ebauche, element)
    else if (element.forme === 'cylindre') dessinerCylindre(ebauche, element)
    else dessinerBarre(ebauche, element)
  })
  return ebauche.terminer()
}
