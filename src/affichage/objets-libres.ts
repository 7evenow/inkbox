import * as THREE from 'three'
import type { Physique } from '../simulation/physique/physique'
import type { FormeLibre, Matiere } from '../ville/elements'
import { batir, peindre } from '../voitures/garage'
import { Ebauche } from './decor'
import type { Loge } from './loge'

const NUMERO = 40_000
/** Les pièces de la voiture ont chacune le leur, après tous les objets. */
const NUMERO_DE_LA_VOITURE = 41_000
/** De plus loin, on ne les voit plus. En mètres. */
const LOIN = 95
/** Le nombre de pans d'un cylindre, et ceux d'une boule. */
const PANS = 16
const [TOURS, ETAGES] = [20, 12]

type Point = readonly [number, number, number]

/** Les sommets d'un objet dans la forme commune, du premier au dernier exclu. */
interface Morceau {
  readonly de: number
  readonly a: number
}

const PLACE = new THREE.Vector3()
const TOUR = new THREE.Quaternion()
const AUTRE = new THREE.Quaternion()
const POINT = new THREE.Vector3()

/**
 * Les objets libres à l'image. Tous ne font qu'une seule forme : déplacer un sommet coûte bien moins que dessiner un objet de plus.
 * Seuls ceux qui bougent sont recalculés. La voiture, elle, est assez grosse pour être à part.
 */
export class ObjetsLibres {
  private readonly forme: THREE.BufferGeometry
  private readonly images: readonly THREE.Object3D[]
  private readonly morceaux: (Morceau | null)[]
  private readonly entiers: (Morceau | null)[]
  private readonly voitures: { readonly n: number; readonly images: readonly THREE.Object3D[] }[]
  /** Chaque sommet dans le repère de son objet. */
  private readonly places: Float32Array
  private readonly normales: Float32Array
  private version = -1
  private defaits = 0

  constructor(loge: Loge, private readonly physique: Physique) {
    const { objets, ensembles } = physique.lieu
    const ebauche = new Ebauche()
    const dessiner = (matiere: Matiere, forme: FormeLibre, numero: number): Morceau => {
      const de = ebauche.nombre
      ebauche.commencer({ x: 0, y: 0, z: 0, matiere }, numero)
      tailler(ebauche, forme)
      return { de, a: ebauche.nombre }
    }
    this.morceaux = objets.map(({ forme, matiere }, n) => (forme.genre === 'voiture' ? null : dessiner(matiere, forme, NUMERO + n)))
    // Ce qui casse se montre d'abord d'un seul bloc : sans ça, on verrait déjà où il va céder.
    this.entiers = ensembles.map(({ solide, casse }, n) => {
      if (casse === undefined) return null
      const forme: FormeLibre = solide.forme === 'cylindre' ? { genre: 'cylindre', rayon: solide.rayon, hauteur: solide.hauteur } : { genre: 'boite', taille: [solide.largeur, solide.hauteur, solide.profondeur] }
      return dessiner(solide.matiere, forme, NUMERO + objets.length + n)
    })
    this.forme = immobile(ebauche.terminer())
    const [place, normale] = [this.forme.getAttribute('position'), this.forme.getAttribute('normal')] as [THREE.BufferAttribute, THREE.BufferAttribute]
    this.places = (place.array as Float32Array).slice()
    this.normales = (normale.array as Float32Array).slice()
    for (const attribut of [place, normale]) attribut.setUsage(THREE.DynamicDrawUsage)
    this.images = loge.porter(this.forme)
    this.voitures = objets.flatMap(({ forme, matiere }, n) => (forme.genre === 'voiture' ? [{ n, images: loge.porter(peindre(batir(forme.modele).entiere, matiere, NUMERO_DE_LA_VOITURE)) }] : []))
  }

  /** `part` : où on en est entre deux pas du jeu, de 0 à 1. */
  placer(oeil: THREE.Vector3, part: number): void {
    const { physique, voitures, images } = this
    const { zone, objets, ensembles } = physique.lieu
    const visible = Math.hypot(Math.max(zone.x[0] - oeil.x, 0, oeil.x - zone.x[1]), Math.max(zone.z[0] - oeil.z, 0, oeil.z - zone.z[1])) < LOIN
    for (const objet of [...images, ...voitures.flatMap((voiture) => voiture.images)]) objet.visible = visible
    if (!visible) return
    const entre = physique.part(part)
    const tout = this.version !== physique.version
    const casse = physique.defaits.filter(Boolean).length
    const change = tout || casse !== this.defaits
    this.version = physique.version
    this.defaits = casse
    let bouge = change
    if (change) {
      this.entiers.forEach((morceau, n) => {
        const { solide } = ensembles[n]!
        PLACE.set(solide.x, solide.y + solide.hauteur / 2, solide.z)
        if (morceau) this.deplacer(morceau, PLACE, TOUR.identity(), !physique.defaits[n])
      })
    }
    objets.forEach((_, n) => {
      if (!change && physique.remue[n] === 0) return
      bouge = true
      this.lire(n, entre)
      const morceau = this.morceaux[n]
      const cache = ensembles.some(({ de, a, casse: seuil }, i) => seuil !== undefined && n >= de && n < a && !physique.defaits[i])
      if (morceau) this.deplacer(morceau, PLACE, TOUR, !cache)
      else for (const image of voitures.find((voiture) => voiture.n === n)!.images) {
        image.position.copy(PLACE)
        image.quaternion.copy(TOUR)
        image.updateMatrixWorld()
      }
    })
    if (!bouge) return
    for (const nom of ['position', 'normal']) this.forme.getAttribute(nom).needsUpdate = true
  }

  /** Met la place d'un objet dans `PLACE` et `TOUR`. */
  private lire(n: number, part: number): void {
    const { avant, places } = this.physique
    const i = n * 7
    PLACE.fromArray(avant, i).lerp(POINT.fromArray(places, i), part)
    TOUR.fromArray(avant, i + 3).slerp(AUTRE.fromArray(places, i + 3), part)
  }

  /** Pose un objet là. Caché, il n'est plus qu'un point : rien ne se dessine. */
  private deplacer({ de, a }: Morceau, place: THREE.Vector3, { x, y, z, w }: THREE.Quaternion, visible: boolean): void {
    const [vers, normales] = [this.forme.getAttribute('position').array as Float32Array, this.forme.getAttribute('normal').array as Float32Array]
    // La même matrice pour tous ses sommets.
    const [m00, m01, m02] = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)]
    const [m10, m11, m12] = [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)]
    const [m20, m21, m22] = [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]
    const taille = visible ? 1 : 0
    for (let i = de * 3; i < a * 3; i += 3) {
      const [px, py, pz] = [this.places[i]! * taille, this.places[i + 1]! * taille, this.places[i + 2]! * taille]
      vers[i] = m00 * px + m01 * py + m02 * pz + place.x
      vers[i + 1] = m10 * px + m11 * py + m12 * pz + place.y
      vers[i + 2] = m20 * px + m21 * py + m22 * pz + place.z
      const [nx, ny, nz] = [this.normales[i]!, this.normales[i + 1]!, this.normales[i + 2]!]
      normales[i] = m00 * nx + m01 * ny + m02 * nz
      normales[i + 1] = m10 * nx + m11 * ny + m12 * nz
      normales[i + 2] = m20 * nx + m21 * ny + m22 * nz
    }
  }
}

/** Un objet qui se déplace ne se fond pas dans l'air : sa place d'origine ne veut rien dire. */
function immobile(forme: THREE.BufferGeometry): THREE.BufferGeometry {
  const { data } = forme.getAttribute('loin') as THREE.InterleavedBufferAttribute
  for (let i = 5; i < data.array.length; i += data.stride) data.array[i] = 0
  return forme
}

const HAUT: Point = [0, 1, 0]

/** Dessine un objet autour de son milieu. */
function tailler(ebauche: Ebauche, forme: FormeLibre): void {
  if (forme.genre === 'boite') bloc(ebauche, [0, 0, 0], forme.taille)
  else if (forme.genre === 'cylindre') tube(ebauche, 0, forme.rayon, forme.hauteur, PANS)
  else if (forme.genre === 'boule') {
    boule(ebauche, forme.rayon)
    tube(ebauche, (forme.rayon + forme.chaine) / 2, 0.05, forme.chaine - forme.rayon, 8)
  } else if (forme.genre === 'eclat') eclat(ebauche, forme.contour, forme.epais)
}

function bloc(ebauche: Ebauche, [x, y, z]: Point, [l, h, p]: Point): void {
  const [a, b, c] = [l / 2, h / 2, p / 2]
  ebauche.face([x - a, y - b, z + c], [1, 0, 0], HAUT, l, h)
  ebauche.face([x + a, y - b, z - c], [-1, 0, 0], HAUT, l, h)
  ebauche.face([x + a, y - b, z + c], [0, 0, -1], HAUT, p, h)
  ebauche.face([x - a, y - b, z - c], [0, 0, 1], HAUT, p, h)
  ebauche.face([x - a, y + b, z + c], [1, 0, 0], [0, 0, -1], l, p)
  ebauche.face([x - a, y - b, z - c], [1, 0, 0], [0, 0, 1], l, p)
}

/** Un cylindre debout, fermé des deux bouts, son milieu à cette hauteur. */
function tube(ebauche: Ebauche, y: number, rayon: number, hauteur: number, pans: number): void {
  const [bas, haut] = [y - hauteur / 2, y + hauteur / 2]
  const rond = (i: number): [number, number] => [Math.sin((i / pans) * 2 * Math.PI), Math.cos((i / pans) * 2 * Math.PI)]
  for (let i = 0; i < pans; i++) {
    const [[s1, c1], [s2, c2]] = [rond(i), rond(i + 1)]
    const large = (2 * Math.PI * rayon) / pans
    const cote = (s: number, c: number, h: number, n: number) => ebauche.sommet([s * rayon, h, c * rayon], [s, 0, c], (i + n) * large, h)
    const [a, b, c, d] = [cote(s1, c1, bas, 0), cote(s2, c2, bas, 1), cote(s2, c2, haut, 1), cote(s1, c1, haut, 0)]
    ebauche.triangle(a, b, c)
    ebauche.triangle(a, c, d)
    for (const [h, sens] of [[haut, 1], [bas, -1]] as const) {
      const [m, p, q] = ([[0, 0], [s1, c1], [s2, c2]] as const).map(([s, k]) => ebauche.sommet([s * rayon, h, k * rayon], [0, sens, 0], s * rayon, k * rayon)) as [number, number, number]
      if (sens > 0) ebauche.triangle(m, p, q)
      else ebauche.triangle(m, q, p)
    }
  }
}

function boule(ebauche: Ebauche, rayon: number): void {
  const grille = Array.from({ length: ETAGES + 1 }, (_, j) => Array.from({ length: TOURS + 1 }, (_, i) => {
    const [haut, angle] = [(j / ETAGES) * Math.PI, (i / TOURS) * 2 * Math.PI]
    const [x, y, z] = [Math.sin(haut) * Math.sin(angle), Math.cos(haut), Math.sin(haut) * Math.cos(angle)]
    return ebauche.sommet([x * rayon, y * rayon, z * rayon], [x, y, z], x * rayon, y * rayon)
  }))
  for (let j = 0; j < ETAGES; j++) for (let i = 0; i < TOURS; i++) {
    const [a, b, c, d] = [grille[j]![i]!, grille[j + 1]![i]!, grille[j + 1]![i + 1]!, grille[j]![i + 1]!]
    if (j > 0) ebauche.triangle(a, c, d)
    if (j < ETAGES - 1) ebauche.triangle(a, b, c)
  }
}

/** Un contour plat, tiré en épaisseur. */
function eclat(ebauche: Ebauche, contour: readonly (readonly [number, number])[], epais: number): void {
  for (const sens of [1, -1]) {
    const coins = contour.map(([u, v]) => ebauche.sommet([u, v, (sens * epais) / 2], [0, 0, sens], u, v))
    for (let i = 1; i < coins.length - 1; i++) {
      if (sens > 0) ebauche.triangle(coins[0]!, coins[i]!, coins[i + 1]!)
      else ebauche.triangle(coins[0]!, coins[i + 1]!, coins[i]!)
    }
  }
  contour.forEach(([u, v], i) => {
    const [u2, v2] = contour[(i + 1) % contour.length]!
    const long = Math.hypot(u2 - u, v2 - v)
    ebauche.face([u, v, epais / 2], [0, 0, -1], [(u2 - u) / long, (v2 - v) / long, 0], epais, long)
  })
}
